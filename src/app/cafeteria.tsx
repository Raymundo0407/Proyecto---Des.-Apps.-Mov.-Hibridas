import React, { useCallback, useEffect, useRef, useState } from 'react';

import {

   View,

   Text,

   ScrollView,

   TouchableOpacity,

   ActivityIndicator,

   Image,

   Alert,

   RefreshControl,

   Modal,

   TextInput,

   KeyboardAvoidingView,

   Platform,

   AppState,

} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRouter } from 'expo-router';

import { SafeAreaView } from 'react-native-safe-area-context';

import * as ImagePicker from 'expo-image-picker';

import { getApiUrl, getApiUrlCache } from '../services/api';

import { styles } from '../styles/cafeteria.styles';

type Seccion = 'inicio' | 'pedidos' | 'productos' | 'ventas' | 'editar' | 'eliminar' | 'ajustes';

type EstadoTienda = 'abierto' | 'cerrado' | 'desconocido';

type CategoriaProducto = 'Alimento' | 'Bebida' | 'Botana';

type Producto = {

   id: number | string;

   nombre: string;

   descripcion?: string;

   precio: number;

   categoria?: string;

   imagen?: string;

};

type Pedido = {

   id: number;

   estado: string;

   total: number;

   fecha: string;

   nombre: string;

   metodo_pago?: string;

   motivo_cancelacion?: string;

   productos: {

      nombre: string;

      imagen?: string;

      cantidad: number;

      subtotal: number;

   }[];

};

async function leerRespuestaJSON(

   respuesta: Response,

   contexto: string

): Promise<any> {

   const texto = await respuesta.text();

   const textoLimpio = texto.replace(/^\uFEFF/, '').trim();

   let datos: any;

   try {

      if (!textoLimpio) {

         throw new Error('El servidor devolvió una respuesta vacía.');

      }

      datos = JSON.parse(textoLimpio);

   } catch {

      console.error(

         `Respuesta no JSON (${contexto}) HTTP ${respuesta.status}:`,

         JSON.stringify(texto.slice(0, 500))

      );

      throw new Error(

         `${contexto}: el servidor devolvió una respuesta JSON inválida (HTTP ${respuesta.status}).`

      );

   }

   if (!respuesta.ok) {

      throw new Error(

         datos?.message || `${contexto}: error HTTP ${respuesta.status}`

      );

   }

   return datos;

}

export default function CafeteriaScreen() {

   const router = useRouter();

   const [seccion, setSeccion] = useState<Seccion>('inicio');

   const [nombre, setNombre] = useState('Cafetería');

   const [estado, setEstado] = useState<EstadoTienda>('desconocido');

   const [productos, setProductos] = useState<Producto[]>([]);

   const [pedidos, setPedidos] = useState<Pedido[]>([]);

   const [cargando, setCargando] = useState(true);

   const [actualizando, setActualizando] = useState(false);

   const [cargandoPedidos, setCargandoPedidos] = useState(false);

   const [cambiandoEstado, setCambiandoEstado] = useState(false);

   const [errorPedidos, setErrorPedidos] = useState('');

   const [productoEditando, setProductoEditando] = useState<Producto | null>(null);

   const [creandoNuevo, setCreandoNuevo] = useState(false);

   const [editNombre, setEditNombre] = useState('');

   const [editDescripcion, setEditDescripcion] = useState('');

   const [editPrecio, setEditPrecio] = useState('');

   const [editCategoria, setEditCategoria] = useState<CategoriaProducto>('Alimento');

   const [editImagen, setEditImagen] = useState<any>(null);

   const [guardandoProducto, setGuardandoProducto] = useState(false);

   const [modalMotivoVisible, setModalMotivoVisible] = useState(false);

   const [pedidoParaCancelar, setPedidoParaCancelar] = useState<number | null>(null);

   const [motivoSeleccionado, setMotivoSeleccionado] = useState('');

   const [procesandoCancelacion, setProcesandoCancelacion] = useState(false);

  // Evita solicitudes duplicadas y conserva referencias para comparar datos.
  const pedidosEnCursoRef = useRef(false);
  const productosEnCursoRef = useRef(false);
  const estadoEnCursoRef = useRef(false);
  const pedidosRef = useRef<Pedido[]>([]);
  const productosRef = useRef<Producto[]>([]);
  const ultimaCargaPedidosRef = useRef(0);
  const ultimaCargaProductosRef = useRef(0);

   const motivosCancelacion = [

      'Producto agotado',

      'No hay disponibilidad para preparar el pedido',

      'Problema con el pago',

      'Cafetería cerrada o sin servicio',

      'Otro motivo',

   ];

   const consultarEstado = useCallback(async () => {
    if (estadoEnCursoRef.current) return;
    estadoEnCursoRef.current = true;
    try {
      const respuesta = await fetch(`${await getApiUrl()}obtener_estado_tienda.php?t=${Date.now()}`, {
        method: 'GET',
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      });
      const datos = await leerRespuestaJSON(respuesta, 'Consultar estado de cafetería');
      if (datos.success !== true) throw new Error(datos.message || 'No se pudo consultar el estado.');
      const valor = String(datos.estado || '').trim().toLowerCase();
      const nuevoEstado: EstadoTienda = ['abierto', 'abierta', '1', 'true'].includes(valor)
        ? 'abierto'
        : ['cerrado', 'cerrada', '0', 'false'].includes(valor)
          ? 'cerrado'
          : 'desconocido';
      setEstado((anterior) => anterior === nuevoEstado ? anterior : nuevoEstado);
    } catch (error) {
      console.error('Error al consultar estado:', error);
      setEstado((anterior) => anterior === 'desconocido' ? anterior : 'desconocido');
    } finally {
      estadoEnCursoRef.current = false;
    }
  }, []);

  const cargarProductos = useCallback(async (forzar = false) => {
    const ahora = Date.now();
    if (productosEnCursoRef.current) return;
    if (!forzar && ultimaCargaProductosRef.current > 0 && ahora - ultimaCargaProductosRef.current < 15000) return;

    productosEnCursoRef.current = true;
    try {
      const token = await AsyncStorage.getItem('tokenUsuario');
      if (!token) throw new Error('No se encontró la sesión.');

      const respuesta = await fetch(`${await getApiUrl()}obtener_productos.php?t=${Date.now()}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      const datos = await leerRespuestaJSON(respuesta, 'Cargar productos');
      if (!Array.isArray(datos)) throw new Error(datos.message || 'La respuesta de productos no es una lista.');

      const lista: Producto[] = datos.map((p: any) => ({
        id: p.id,
        nombre: String(p.nombre || 'Producto'),
        descripcion: p.descripcion || '',
        precio: Number(p.precio) || 0,
        categoria: p.categoria || '',
        imagen: p.imagen || '',
      }));

      // No provoca un render si el catálogo recibido es idéntico al actual.
      if (JSON.stringify(productosRef.current) !== JSON.stringify(lista)) {
        productosRef.current = lista;
        setProductos(lista);
      }
      ultimaCargaProductosRef.current = Date.now();
    } catch (error) {
      console.error('Error al cargar productos:', error);
    } finally {
      productosEnCursoRef.current = false;
    }
  }, []);

  const cargarPedidos = useCallback(async (mostrarError = false, forzar = false) => {
    const ahora = Date.now();
    if (pedidosEnCursoRef.current) return;
    if (!forzar && ultimaCargaPedidosRef.current > 0 && ahora - ultimaCargaPedidosRef.current < 2500) return;

    pedidosEnCursoRef.current = true;
    if (pedidosRef.current.length === 0 || mostrarError) setCargandoPedidos(true);

    try {
      const token = await AsyncStorage.getItem('tokenUsuario');
      if (!token) throw new Error('No se encontró la sesión.');

      const respuesta = await fetch(`${await getApiUrl()}obtener_pedidos_cafeteria.php?t=${Date.now()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });

      const datos = await leerRespuestaJSON(respuesta, 'Cargar pedidos');
      if (!Array.isArray(datos)) {
        throw new Error(datos.message || 'El PHP no devolvió una lista de pedidos.');
      }

      const lista: Pedido[] = datos.map((p: any) => ({
        id: Number(p.id),
        estado: String(p.estado || '').toLowerCase(),
        total: Number(p.total) || 0,
        fecha: String(p.fecha || ''),
        nombre: String(p.nombre || 'Alumno'),
        metodo_pago: p.metodo_pago || '',
        motivo_cancelacion: p.motivo_cancelacion || '',
        productos: Array.isArray(p.productos)
          ? p.productos.map((producto: any) => ({
              nombre: String(producto.nombre || 'Producto'),
              imagen: producto.imagen || '',
              cantidad: Number(producto.cantidad) || 0,
              subtotal: Number(producto.subtotal) || 0,
            }))
          : [],
      }));

      // Evita renderizados completos cuando los pedidos no cambiaron.
      if (JSON.stringify(pedidosRef.current) !== JSON.stringify(lista)) {
        pedidosRef.current = lista;
        setPedidos(lista);
      }
      ultimaCargaPedidosRef.current = Date.now();
      setErrorPedidos('');
    } catch (error: any) {
      const mensaje = error?.message || 'No se pudieron cargar los pedidos.';
      setErrorPedidos(mensaje);
      console.error('Error al cargar pedidos:', mensaje);
      if (mostrarError) Alert.alert('No se pudieron actualizar los pedidos', mensaje);
    } finally {
      pedidosEnCursoRef.current = false;
      setCargandoPedidos(false);
    }
  }, []);

  const cargarDatos = useCallback(async (manual = false) => {

      if (manual) setActualizando(true);

      else setCargando(true);

      await Promise.all([consultarEstado(), cargarProductos(manual), cargarPedidos(false, manual)]);

      setCargando(false);

      setActualizando(false);

   }, [consultarEstado, cargarProductos, cargarPedidos]);

   useEffect(() => {

      let activo = true;

      const iniciar = async () => {

         try {

            const datos = await AsyncStorage.multiGet(['nombreUsuario', 'rolUsuario']);

            const nombreGuardado = datos[0][1];

            const rol = datos[1][1];

            if (rol !== 'cafeteria') {

               router.replace('/');

               return;

            }

            if (activo) {

               if (nombreGuardado) setNombre(nombreGuardado);

               cargarDatos();

            }

         } catch (error) {

            console.error('Error al iniciar panel:', error);

         }

      };

      iniciar();

      // Consulta el estado cada 30 segundos para reducir tráfico sin perder actualización.
    const intervaloEstado = setInterval(() => { consultarEstado(); }, 30000);

      return () => {

         activo = false;

         clearInterval(intervaloEstado);

      };

   }, [router, cargarDatos, consultarEstado, cargarPedidos]);

   // Sincroniza los pedidos en TODAS las secciones del panel.
   // Detecta pedidos recién creados y cuando el alumno confirma que ya recogió uno.
   useEffect(() => {
      let activo = true;

      const consultarPedidos = () => {
         if (activo && AppState.currentState === 'active') {
            void cargarPedidos(false);
         }
      };

      // Revisa el servidor cada 3 segundos sin bloquear la interfaz.
      const intervaloPedidos = setInterval(consultarPedidos, 3000);

      const suscripcionApp = AppState.addEventListener('change', (estadoApp) => {
         if (estadoApp === 'active' && activo) {
            // Al regresar a la app, consulta inmediatamente sin esperar al intervalo.
            ultimaCargaPedidosRef.current = 0;
            void cargarPedidos(false, true);
         }
      });

      return () => {
         activo = false;
         clearInterval(intervaloPedidos);
         suscripcionApp.remove();
      };
   }, [cargarPedidos]);

   const obtenerUrlImagen = (imagen?: string) => {
      if (!imagen) return undefined;
      if (imagen.startsWith('http://') || imagen.startsWith('https://')) return imagen;

      // API_URL termina en /API/, pero las imágenes se sirven desde la carpeta principal del proyecto.
      const base = getApiUrlCache().replace(/API\/?$/, '');
      const ruta = imagen.replace(/^\/+/, '').replace(/^API\//i, '');
      return `${base}${ruta}`;
   };

   const cambiarEstadoTienda = () => {
      if (estado === 'desconocido' || cambiandoEstado) return;

      const nuevoEstado = estado === 'abierto' ? 'cerrado' : 'abierto';

      const ejecutarCambio = async () => {
         try {
            setCambiandoEstado(true);

            const token = await AsyncStorage.getItem('tokenUsuario');
            if (!token) {
               throw new Error('No se encontró la sesión. Inicia sesión nuevamente.');
            }

            const apiUrl = await getApiUrl();

            const respuesta = await fetch(`${apiUrl}cambiar_estado.php`, {
               method: 'POST',
               headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                  Accept: 'application/json',
               },
               body: JSON.stringify({ estado: nuevoEstado }),
            });

            const resultado = await leerRespuestaJSON(
               respuesta,
               'Cambiar estado de cafetería'
            );

            if (resultado.success !== true) {
               throw new Error(resultado.message || 'El servidor no pudo cambiar el estado.');
            }

            const verificacion = await fetch(
               `${apiUrl}obtener_estado_tienda.php?t=${Date.now()}`,
               {
                  method: 'GET',
                  headers: {
                     Accept: 'application/json',
                     'Cache-Control': 'no-cache',
                  },
               }
            );

            const datosEstado = await leerRespuestaJSON(
               verificacion,
               'Verificar estado de cafetería'
            );

            if (datosEstado.success !== true) {
               throw new Error(datosEstado.message || 'No se pudo verificar el estado.');
            }

            const estadoGuardado = String(datosEstado.estado || '').trim().toLowerCase();
            const estadoConfirmado: EstadoTienda =
               ['abierto', 'abierta', '1', 'true'].includes(estadoGuardado)
                  ? 'abierto'
                  : ['cerrado', 'cerrada', '0', 'false'].includes(estadoGuardado)
                     ? 'cerrado'
                     : 'desconocido';

            if (estadoConfirmado !== nuevoEstado) {
               throw new Error(
                  `El servidor no confirmó el cambio. Estado recibido: ${estadoGuardado || 'desconocido'}.`
               );
            }

            setEstado(estadoConfirmado);
            const mensaje = nuevoEstado === 'cerrado'
               ? 'La cafetería se cerró correctamente.'
               : 'La cafetería está abierta.';

            if (Platform.OS === 'web') {
               window.alert(mensaje);
            } else {
               Alert.alert('Estado actualizado', mensaje);
            }
         } catch (error: any) {
            console.error('Error al cambiar estado de cafetería:', error);
            const mensaje = error?.message || 'No se pudo cambiar el estado de la cafetería.';

            if (Platform.OS === 'web') {
               window.alert(`Error: ${mensaje}`);
            } else {
               Alert.alert('Error', mensaje);
            }
         } finally {
            setCambiandoEstado(false);
         }
      };

      if (Platform.OS === 'web') {
         const aceptado = window.confirm(
            nuevoEstado === 'cerrado'
               ? '¿Deseas cerrar temporalmente la cafetería?'
               : '¿Deseas abrir la cafetería?'
         );

         if (aceptado) {
            void ejecutarCambio();
         }
         return;
      }

      Alert.alert(
         nuevoEstado === 'cerrado' ? 'Cerrar cafetería' : 'Abrir cafetería',
         nuevoEstado === 'cerrado'
            ? '¿Deseas cerrar temporalmente la cafetería?'
            : '¿Deseas abrir la cafetería?',
         [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Confirmar', onPress: () => { void ejecutarCambio(); } },
         ]
      );
   };

   const enviarCambioEstadoPedido = async (
      pedidoId: number,
      nuevoEstado: 'aceptado' | 'en_preparacion' | 'listo' | 'cancelado',
      motivo?: string
   ): Promise<boolean> => {
      try {
         const token = await AsyncStorage.getItem('tokenUsuario');
         if (!token) throw new Error('No se encontró la sesión. Inicia sesión nuevamente.');

         const respuesta = await fetch(`${await getApiUrl()}cambiar_estado_pedido_cafeteria.php`, {
            method: 'POST',
            headers: {
               'Content-Type': 'application/json',
               Authorization: `Bearer ${token}`,
               Accept: 'application/json',
            },
            body: JSON.stringify({
               pedido_id: pedidoId,
               estado: nuevoEstado,
               motivo_cancelacion: motivo || null,
            }),
         });

         const resultado = await leerRespuestaJSON(respuesta, 'Actualizar pedido');
         if (resultado.success !== true) {
            throw new Error(resultado.message || 'No se pudo actualizar el pedido.');
         }

         const pedidosActualizados = pedidosRef.current.map((pedido) =>
            pedido.id === pedidoId
               ? {
                    ...pedido,
                    estado: nuevoEstado,
                    motivo_cancelacion: nuevoEstado === 'cancelado'
                       ? (motivo || pedido.motivo_cancelacion || '')
                       : pedido.motivo_cancelacion,
                 }
               : pedido
         );

         pedidosRef.current = pedidosActualizados;
         setPedidos(pedidosActualizados);
         void cargarPedidos(false, true);

         const mensajes: Record<string, string> = {
            aceptado: 'El pedido fue aceptado.',
            en_preparacion: 'El pedido pasó a preparación.',
            listo: 'El alumno ya puede recoger su pedido.',
            cancelado: 'El pedido fue cancelado y el motivo se notificó al alumno.',
         };

         if (Platform.OS === 'web') {
            window.alert(mensajes[nuevoEstado] || 'El pedido fue actualizado.');
         } else {
            Alert.alert('Correcto', mensajes[nuevoEstado] || 'El pedido fue actualizado.');
         }

         return true;
      } catch (error: any) {
         const mensaje = error?.message || 'No se pudo actualizar el pedido.';
         console.error('Error al actualizar pedido:', error);

         if (Platform.OS === 'web') {
            window.alert(`Error: ${mensaje}`);
         } else {
            Alert.alert('Error', mensaje);
         }

         return false;
      }
   };

   const actualizarPedido = (
      pedidoId: number,
      nuevoEstado: 'aceptado' | 'en_preparacion' | 'listo' | 'cancelado'
   ) => {
      if (nuevoEstado === 'cancelado') {
         setPedidoParaCancelar(pedidoId);
         setMotivoSeleccionado('');
         setModalMotivoVisible(true);
         return;
      }

      const textos: Record<string, { titulo: string; mensaje: string }> = {
         aceptado: {
            titulo: 'Aceptar pedido',
            mensaje: '¿Confirmas que aceptas este pedido?',
         },
         en_preparacion: {
            titulo: 'Iniciar preparación',
            mensaje: '¿Confirmas que comenzarás a preparar este pedido?',
         },
         listo: {
            titulo: 'Marcar como listo',
            mensaje: '¿Confirmas que el pedido ya está listo para recoger?',
         },
      };

      const texto = textos[nuevoEstado];

      if (Platform.OS === 'web') {
         const confirmar = window.confirm(`${texto.titulo}\n\n${texto.mensaje}`);
         if (confirmar) {
            void enviarCambioEstadoPedido(pedidoId, nuevoEstado);
         }
         return;
      }

      Alert.alert(texto.titulo, texto.mensaje, [
         { text: 'Volver', style: 'cancel' },
         {
            text: 'Confirmar',
            onPress: () => {
               void enviarCambioEstadoPedido(pedidoId, nuevoEstado);
            },
         },
      ]);
   };

   const confirmarCancelacion = async () => {

      if (!pedidoParaCancelar || !motivoSeleccionado || procesandoCancelacion) return;

      setProcesandoCancelacion(true);

      try {

         const motivo = motivoSeleccionado === 'Otro motivo'

            ? 'Otro motivo (consulta directamente con la cafetería)'

            : motivoSeleccionado;

         const actualizado = await enviarCambioEstadoPedido(pedidoParaCancelar, 'cancelado', motivo);

         if (actualizado) {

            setModalMotivoVisible(false);

            setPedidoParaCancelar(null);

            setMotivoSeleccionado('');

         }

      } finally {

         setProcesandoCancelacion(false);

      }

   };

   const cerrarModalMotivos = () => {

      if (procesandoCancelacion) return;

      setModalMotivoVisible(false);

      setPedidoParaCancelar(null);

      setMotivoSeleccionado('');

   };

   const cerrarSesion = () => {

      const ejecutarCierreSesion = async () => {

         try {

            await AsyncStorage.multiRemove([

               'tokenUsuario',

               'nombreUsuario',

               'matriculaUsuario',

               'universidadUsuario',

               'usuario_id',

               'rolUsuario',

            ]);

            router.replace('/');

         } catch (error) {

            console.error('Error al cerrar sesión:', error);

            if (Platform.OS === 'web') {

               window.alert('No se pudo cerrar la sesión. Inténtalo nuevamente.');

            } else {

               Alert.alert('Error', 'No se pudo cerrar la sesión.');

            }

         }

      };

      if (Platform.OS === 'web') {

         const confirmar = window.confirm(

            '¿Deseas cerrar sesión del panel de cafetería?'

         );

         if (confirmar) {

            void ejecutarCierreSesion();

         }

         return;

      }

      Alert.alert(

         'Cerrar sesión',

         '¿Deseas salir del panel de cafetería?',

         [

            { text: 'Cancelar', style: 'cancel' },

            {

               text: 'Salir',

               style: 'destructive',

               onPress: () => {

                  void ejecutarCierreSesion();

               },

            },

         ]

      );

   };

   const cambiarSeccion = (valor: Seccion) => {

      setSeccion(valor);

      if (valor === 'productos' || valor === 'editar' || valor === 'eliminar') cargarProductos();
      // Pedidos y ventas se consultan al entrar y se mantienen sincronizados con el efecto de polling.

   };

   const estadoTexto = estado === 'abierto' ? 'Abierta'

      : estado === 'cerrado' ? 'Cerrada' : 'Sin conexión';

   const colorEstado = estado === 'abierto' ? '#159653'

      : estado === 'cerrado' ? '#E34F32' : '#A18B70';

   const renderInicio = () => (

      <>

         <View style={styles.welcome}>

            <View style={styles.welcomeTextContainer}>

               <Text style={styles.greeting}>¡Hola, bienvenido!</Text>

               <Text style={styles.userName}>{nombre}</Text>

               <Text style={styles.welcomeSubtitle}>Este es el resumen de tu cafetería.</Text>

            </View>

            <View style={styles.avatar}>

               <Ionicons name="storefront" size={30} color="#FFFFFF" />

            </View>

         </View>

         <View style={styles.statusCard}>

            <View style={styles.statusIcon}>

               <Ionicons name="storefront-outline" size={25} color="#E87522" />

            </View>

            <View style={styles.statusInfo}>

               <Text style={styles.cardTitle}>Estado de la cafetería</Text>

               <Text style={styles.mutedSmall}>Se actualiza automáticamente</Text>

            </View>

            <View style={[styles.statusBadge, { backgroundColor: `${colorEstado}20` }]}>

               <View style={[styles.statusDot, { backgroundColor: colorEstado }]} />

               <Text style={[styles.statusText, { color: colorEstado }]}>{estadoTexto}</Text>

            </View>

         </View>

         <TouchableOpacity

            style={[

               styles.storeToggleButton,

               estado === 'abierto' ? styles.storeCloseButton : styles.storeOpenButton,

               (estado === 'desconocido' || cambiandoEstado) && styles.disabledButton,

            ]}

            onPress={cambiarEstadoTienda}

            disabled={estado === 'desconocido' || cambiandoEstado}

            activeOpacity={0.85}

         >

            {cambiandoEstado ? <ActivityIndicator color="#FFFFFF" /> : (

               <Ionicons

                  name={estado === 'abierto' ? 'lock-closed-outline' : 'lock-open-outline'}

                  size={22}

                  color="#FFFFFF"

               />

            )}

            <Text style={styles.storeToggleText}>

               {cambiandoEstado ? 'Actualizando...' : estado === 'abierto'

                  ? 'Cerrar cafetería' : estado === 'cerrado' ? 'Abrir cafetería' : 'Estado no disponible'}

            </Text>

         </TouchableOpacity>

         <View style={styles.sectionHeading}>

            <Text style={styles.sectionTitle}>Resumen general</Text>

            <Text style={styles.mutedSmall}>Tu cafetería</Text>

         </View>

         <View style={styles.statsGrid}>

            <TouchableOpacity

               style={styles.statCard}

               activeOpacity={0.75}

               onPress={() => cambiarSeccion('pedidos')}

            >

               <View style={[styles.statIcon, styles.greenIcon]}>

                  <Ionicons name="receipt-outline" size={23} color="#159653" />

               </View>

               <Text style={styles.statNumber}>

                  {pedidos.filter(p => p.estado === 'pendiente').length}

               </Text>

               <Text style={styles.statLabel}>Pedidos pendientes</Text>

               <Text style={styles.mutedSmall}>Ver pedidos</Text>

            </TouchableOpacity>

            <TouchableOpacity

               style={styles.statCard}

               activeOpacity={0.75}

               onPress={() => cambiarSeccion('productos')}

            >

               <View style={[styles.statIcon, styles.orangeIcon]}>

                  <Ionicons name="fast-food-outline" size={23} color="#E87522" />

               </View>

               <Text style={styles.statNumber}>{productos.length}</Text>

               <Text style={styles.statLabel}>Productos registrados</Text>

               <Text style={styles.mutedSmall}>Ver productos</Text>

            </TouchableOpacity>

         </View>

         <View style={styles.sectionHeading}>

            <Text style={styles.sectionTitle}>Administrar publicaciones</Text>

         </View>

         <TouchableOpacity style={styles.quickCard} onPress={abrirNuevoProducto} activeOpacity={0.8}>

            <View style={[styles.quickIcon, { backgroundColor: '#E7F5EA' }]}>

               <Ionicons name="add-circle-outline" size={24} color="#23864B" />

            </View>

            <View style={styles.quickInfo}>

               <Text style={styles.quickTitle}>Agregar nuevo producto</Text>

               <Text style={styles.mutedSmall}>Publica un alimento, bebida o botana en tu catálogo</Text>

            </View>

            <Ionicons name="chevron-forward" size={22} color="#A18B70" />

         </TouchableOpacity>

         <TouchableOpacity style={styles.quickCard} onPress={() => cambiarSeccion('editar')} activeOpacity={0.8}>

            <View style={[styles.quickIcon, styles.orangeIcon]}>

               <Ionicons name="create-outline" size={24} color="#E87522" />

            </View>

            <View style={styles.quickInfo}>

               <Text style={styles.quickTitle}>Editar publicación</Text>

               <Text style={styles.mutedSmall}>Modificar título, descripción, precio, categoría y fotografía</Text>

            </View>

            <Ionicons name="chevron-forward" size={22} color="#A18B70" />

         </TouchableOpacity>

         <TouchableOpacity style={styles.quickCard} onPress={() => cambiarSeccion('eliminar')} activeOpacity={0.8}>

            <View style={[styles.quickIcon, { backgroundColor: '#FDECEA' }]}>

               <Ionicons name="trash-outline" size={24} color="#C43D35" />

            </View>

            <View style={styles.quickInfo}>

               <Text style={styles.quickTitle}>Eliminar publicación</Text>

               <Text style={styles.mutedSmall}>Retirar un producto del catálogo de alumnos</Text>

            </View>

            <Ionicons name="chevron-forward" size={22} color="#A18B70" />

         </TouchableOpacity>

      </>

   );

   const abrirNuevoProducto = () => {

      setProductoEditando(null);

      setEditNombre('');

      setEditDescripcion('');

      setEditPrecio('');

      setEditCategoria('Alimento');

      setEditImagen(null);

      setCreandoNuevo(true);

   };

   const abrirEditorProducto = (producto: Producto) => {

      setCreandoNuevo(false);

      setProductoEditando(producto);

      setEditNombre(producto.nombre || '');

      setEditDescripcion(producto.descripcion || '');

      setEditPrecio(String(producto.precio ?? ''));

      const categoria = String(producto.categoria || 'Alimento');

      setEditCategoria((['Alimento', 'Bebida', 'Botana'].includes(categoria) ? categoria : 'Alimento') as CategoriaProducto);

      setEditImagen(null);

   };

   const tomarFotoProducto = async () => {
      try {
         let foto: ImagePicker.ImagePickerResult;

         if (Platform.OS === 'web') {
            // En navegador se selecciona una imagen desde el equipo.
            foto = await ImagePicker.launchImageLibraryAsync({
               mediaTypes: ['images'],
               allowsEditing: true,
               aspect: [1, 1],
               quality: 0.65,
               base64: true,
            });
         } else {
            // En Android se conserva la captura desde la cámara.
            const permiso = await ImagePicker.requestCameraPermissionsAsync();

            if (!permiso.granted) {
               Alert.alert('Permiso requerido', 'Permite el acceso a la cámara para tomar la foto del producto.');
               return;
            }

            foto = await ImagePicker.launchCameraAsync({
               mediaTypes: ['images'],
               allowsEditing: true,
               aspect: [1, 1],
               quality: 0.65,
               base64: true,
            });
         }

         if (!foto.canceled && foto.assets?.[0]) {
            setEditImagen(foto.assets[0]);
         }
      } catch (error: any) {
         console.error('Error al seleccionar imagen:', error);
         Alert.alert('Error', error?.message || 'No se pudo seleccionar la imagen.');
      }
   };

   const guardarEdicionProducto = async () => {

      if (!productoEditando) return;

      const precio = Number(editPrecio.replace(',', '.'));

      if (!editNombre.trim() || !editDescripcion.trim() || !Number.isFinite(precio) || precio <= 0) {

         Alert.alert('Datos incompletos', 'Escribe el título, la descripción y un precio válido mayor a cero.');

         return;

      }

      try {

         setGuardandoProducto(true);

         const token = await AsyncStorage.getItem('tokenUsuario');

         if (!token) throw new Error('No se encontró la sesión.');

         // Enviar los datos como JSON. La imagen viaja en Base64 para evitar

         // el error Unsupported FormDataPart implementation en Android.

         const cuerpo = {

            id: productoEditando.id,

            nombre: editNombre.trim(),

            descripcion: editDescripcion.trim(),

            precio: precio.toFixed(2),

            categoria: editCategoria,

            imagen_base64: editImagen?.base64 || null,

            imagen_mime: editImagen?.mimeType || 'image/jpeg',

         };

         const respuesta = await fetch(`${await getApiUrl()}editar_producto.php`, {

            method: 'POST',

            headers: {

               'Content-Type': 'application/json',

               Authorization: `Bearer ${token}`,

               Accept: 'application/json',

            },

            body: JSON.stringify(cuerpo),

         });

         const resultado = await leerRespuestaJSON(respuesta, 'Editar producto');

         if (!resultado.success) throw new Error(resultado.message || 'No se pudo guardar el producto.');

         setProductoEditando(null);

         setEditImagen(null);

         await cargarProductos(true);

         Alert.alert('Publicación actualizada', 'Los cambios del producto se guardaron correctamente.');

      } catch (error: any) {

         Alert.alert('Error', error?.message || 'No se pudo actualizar el producto.');

      } finally {

         setGuardandoProducto(false);

      }

   };

   const guardarNuevoProducto = async () => {

      const precio = Number(editPrecio.replace(',', '.'));

      if (!editNombre.trim() || !editDescripcion.trim() || !Number.isFinite(precio) || precio <= 0) {

         Alert.alert('Datos incompletos', 'Escribe el título, la descripción y un precio válido mayor a cero.');

         return;

      }

      try {

         setGuardandoProducto(true);

         const token = await AsyncStorage.getItem('tokenUsuario');

         if (!token) throw new Error('No se encontró la sesión.');

         const respuesta = await fetch(`${await getApiUrl()}agregarProducto.php`, {

            method: 'POST',

            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Accept: 'application/json' },

            body: JSON.stringify({

               nombre: editNombre.trim(), descripcion: editDescripcion.trim(), precio: precio.toFixed(2),

               categoria: editCategoria, imagen_base64: editImagen?.base64 || null,

               imagen_mime: editImagen?.mimeType || 'image/jpeg',

            }),

         });

         const resultado = await leerRespuestaJSON(respuesta, 'Crear producto');

         if (!resultado.success) throw new Error(resultado.message || 'No se pudo crear el producto.');

         setCreandoNuevo(false);

         setEditImagen(null);

         await cargarProductos(true);

         setSeccion('productos');

         Alert.alert('Producto agregado', 'La nueva publicación ya está en tu catálogo.');

      } catch (error: any) {

         Alert.alert('Error', error?.message || 'No se pudo agregar el producto.');

      } finally {

         setGuardandoProducto(false);

      }

   };

   const eliminarProducto = (producto: Producto) => {

      Alert.alert('Eliminar publicación', `¿Deseas eliminar \\\\\\\\"${producto.nombre}\\\\\\\\" del catálogo?`, [

         { text: 'Cancelar', style: 'cancel' },

         { text: 'Eliminar', style: 'destructive', onPress: async () => {

            try {

               const token = await AsyncStorage.getItem('tokenUsuario');

               if (!token) throw new Error('No se encontró la sesión.');

               const respuesta = await fetch(`${await getApiUrl()}eliminar_producto.php`, {

                  method: 'POST',

                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Accept: 'application/json' },

                  body: JSON.stringify({ id: producto.id }),

               });

               const resultado = await leerRespuestaJSON(respuesta, 'Eliminar producto');

               if (!resultado.success) throw new Error(resultado.message || 'No se pudo eliminar.');

               await cargarProductos(true);

               Alert.alert('Operación completada', resultado.message || 'La publicación fue retirada del catálogo.');

            } catch (error: any) {

               Alert.alert('Error', error?.message || 'No se pudo eliminar el producto.');

            }

         } },

      ]);

   };

   const renderProductos = (modo: 'consulta' | 'editar' | 'eliminar' = 'consulta') => (

      <>

         <View style={styles.pageHeading}>

            <Text style={styles.pageTitle}>{modo === 'consulta' ? 'Productos registrados' : modo === 'editar' ? 'Editar publicación' : 'Eliminar publicación'}</Text>

            <Text style={styles.muted}>{modo === 'consulta' ? 'Consulta los productos registrados en tu cafetería.' : modo === 'editar' ? 'Selecciona un producto para modificar su información.' : 'Selecciona el producto que deseas retirar del catálogo.'}</Text>

         </View>

         <View style={styles.productCount}>

            <Ionicons name="fast-food-outline" size={23} color="#E87522" />

            <Text style={styles.productCountText}>{productos.length} productos registrados</Text>

         </View>

         {productos.length === 0 ? (

            <View style={styles.emptyCard}>

               <Ionicons name="basket-outline" size={45} color="#E87522" />

               <Text style={styles.emptyTitle}>No hay productos</Text>

               <Text style={styles.mutedCenter}>Todavía no hay productos para mostrar.</Text>

            </View>

         ) : productos.map(producto => {

            const imagenUrl = obtenerUrlImagen(producto.imagen);

            return (

               <View style={styles.productCard} key={String(producto.id)}>

                  {imagenUrl ? (

                     <Image source={{ uri: imagenUrl }} style={styles.productImage} resizeMode="cover" />

                  ) : (

                     <View style={[styles.productImage, styles.imagePlaceholder]}>

                        <Ionicons name="image-outline" size={32} color="#B9A98F" />

                     </View>

                  )}

                  <View style={styles.productInfo}>

                     <Text style={styles.productName}>{producto.nombre}</Text>

                     <Text style={styles.mutedSmall} numberOfLines={2}>

                        {producto.descripcion || producto.categoria || 'Sin descripción'}

                     </Text>

                     <Text style={styles.productPrice}>${producto.precio.toFixed(2)}</Text>

                     {modo === 'editar' && (

                        <TouchableOpacity onPress={() => abrirEditorProducto(producto)} activeOpacity={0.8} style={{ marginTop: 12, backgroundColor: '#FFF0DF', borderWidth: 1, borderColor: '#F2C99F', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>

                           <Ionicons name="create-outline" size={17} color="#B95C16" />

                           <Text style={{ color: '#B95C16', fontWeight: '800' }}>Editar</Text>

                        </TouchableOpacity>

                     )}

                     {modo === 'eliminar' && (

                        <TouchableOpacity onPress={() => eliminarProducto(producto)} activeOpacity={0.8} style={{ marginTop: 12, backgroundColor: '#FDECEA', borderWidth: 1, borderColor: '#F2BDB8', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>

                           <Ionicons name="trash-outline" size={17} color="#C43D35" />

                           <Text style={{ color: '#C43D35', fontWeight: '800' }}>Eliminar</Text>

                        </TouchableOpacity>

                     )}

                  </View>

               </View>

            );

         })}

      </>

   );

   const renderPedido = (pedido: Pedido) => {

      const color = pedido.estado === 'pendiente' ? '#D97706'

         : ['aceptado', 'en_preparacion', 'listo'].includes(pedido.estado) ? '#159653'

         : pedido.estado === 'completado' ? '#3977B8' : '#D9433A';

      return (

         <View style={styles.orderCard} key={pedido.id}>

            <View style={styles.orderTop}>

               <Text style={styles.orderNumber}>Pedido #{pedido.id}</Text>

               <View style={[styles.orderBadge, { backgroundColor: `${color}20` }]}>

                  <Text style={[styles.orderBadgeText, { color }]}>{pedido.estado.toUpperCase()}</Text>

               </View>

            </View>

            <Text style={styles.orderCustomer}>{pedido.nombre}</Text>

            <Text style={styles.orderDate}>{pedido.fecha}</Text>

            <View style={styles.orderDivider} />

            {pedido.productos.map((producto, index) => {

               const imagenUrl = obtenerUrlImagen(producto.imagen);

               return (

                  <View
                     style={[
                        styles.orderProduct,
                        { alignItems: 'center', gap: 10, paddingVertical: 8 },
                     ]}
                     key={`${pedido.id}-${index}`}
                  >

                     {imagenUrl ? (
                        <Image
                           source={{ uri: imagenUrl }}
                           style={{
                              width: 58,
                              height: 58,
                              borderRadius: 10,
                              backgroundColor: '#F1E5D8',
                           }}
                           resizeMode="cover"
                        />
                     ) : (
                        <View
                           style={{
                              width: 58,
                              height: 58,
                              borderRadius: 10,
                              backgroundColor: '#F1E5D8',
                              alignItems: 'center',
                              justifyContent: 'center',
                           }}
                        >
                           <Ionicons name="image-outline" size={25} color="#A18B70" />
                        </View>
                     )}

                     <View style={[styles.orderProductInfo, { flex: 1 }]}>
                        <Text style={styles.orderProductName}>{producto.nombre}</Text>
                        <Text style={styles.orderProductDetail}>Cantidad: {producto.cantidad}</Text>
                     </View>

                     <Text style={styles.orderSubtotal}>${Number(producto.subtotal).toFixed(2)}</Text>

                  </View>

               );
            })}

            <View style={styles.orderTotalRow}>

               <Text style={styles.orderTotalLabel}>Total del pedido</Text>

               <Text style={styles.orderTotal}>${Number(pedido.total).toFixed(2)}</Text>

            </View>

            {pedido.metodo_pago ? (

               <Text style={styles.orderPayment}>Método de pago: {pedido.metodo_pago}</Text>

            ) : null}

            {pedido.estado === 'pendiente' && (

               <View style={styles.orderActions}>

                  <TouchableOpacity style={styles.readyButton} onPress={() => actualizarPedido(pedido.id, 'aceptado')} activeOpacity={0.8}>

                     <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />

                     <Text style={styles.orderActionText}>Aceptar pedido</Text>

                  </TouchableOpacity>

                  <TouchableOpacity style={styles.cancelButton} onPress={() => actualizarPedido(pedido.id, 'cancelado')} activeOpacity={0.8}>

                     <Ionicons name="close-circle-outline" size={19} color="#FFFFFF" />

                     <Text style={styles.orderActionText}>Cancelar</Text>

                  </TouchableOpacity>

               </View>

            )}

            {pedido.estado === 'aceptado' && (

               <TouchableOpacity style={[styles.readyButton, { marginTop: 12 }]} onPress={() => actualizarPedido(pedido.id, 'en_preparacion')}>

                  <Ionicons name="restaurant-outline" size={19} color="#FFFFFF" />

                  <Text style={styles.orderActionText}>Comenzar preparación</Text>

               </TouchableOpacity>

            )}

            {pedido.estado === 'en_preparacion' && (

               <TouchableOpacity style={[styles.readyButton, { marginTop: 12, backgroundColor: '#159653' }]} onPress={() => actualizarPedido(pedido.id, 'listo')}>

                  <Ionicons name="checkmark-done-circle-outline" size={19} color="#FFFFFF" />

                  <Text style={styles.orderActionText}>Marcar listo para recoger</Text>

               </TouchableOpacity>

            )}

            {pedido.estado === 'listo' && (

               <View style={styles.readyNotice}>

                  <Ionicons name="checkmark-circle" size={20} color="#159653" />

                  <Text style={styles.readyNoticeText}>Listo para recoger. Esperando confirmación del alumno.</Text>

               </View>

            )}

            {pedido.estado === 'completado' && (

               <Text style={styles.completedNotice}>Pedido completado correctamente</Text>

            )}

            {pedido.estado === 'cancelado' && (

               <View style={{ marginTop: 10 }}>

                  <Text style={styles.cancelledNotice}>Pedido cancelado</Text>

                  {!!pedido.motivo_cancelacion && (

                     <Text style={{ color: '#A33A32', fontSize: 12, marginTop: 5 }}>Motivo: {pedido.motivo_cancelacion}</Text>

                  )}

               </View>

            )}

         </View>

      );

   };

   const renderPedidos = () => {

      const pendientes = pedidos.filter(p => p.estado === 'pendiente');

      const aceptados = pedidos.filter(p => p.estado === 'aceptado');

      const preparacion = pedidos.filter(p => p.estado === 'en_preparacion');

      const listos = pedidos.filter(p => p.estado === 'listo');

      const finalizados = pedidos.filter(p => p.estado === 'completado' || p.estado === 'cancelado');

      return (

         <>

            <View style={styles.pageHeading}>

               <Text style={styles.pageTitle}>Pedidos</Text>

               <Text style={styles.muted}>Administra los pedidos de los alumnos.</Text>

            </View>

            <View style={styles.orderSummary}>

               <View style={styles.orderSummaryItem}>

                  <Text style={styles.orderSummaryNumber}>{pendientes.length}</Text>

                  <Text style={styles.orderSummaryLabel}>Pendientes</Text>

               </View>

               <View style={styles.orderSummaryItem}>

                  <Text style={styles.orderSummaryNumber}>{aceptados.length + preparacion.length + listos.length}</Text>

                  <Text style={styles.orderSummaryLabel}>En proceso</Text>

               </View>

               <View style={styles.orderSummaryItem}>

                  <Text style={styles.orderSummaryNumber}>{finalizados.length}</Text>

                  <Text style={styles.orderSummaryLabel}>Finalizados</Text>

               </View>

            </View>

            <TouchableOpacity

               style={[styles.refreshOrdersButton, cargandoPedidos && { opacity: 0.65 }]}

               onPress={() => cargarPedidos(true, true)}

               disabled={cargandoPedidos}

               activeOpacity={0.8}

            >

               {cargandoPedidos ? (

                  <ActivityIndicator size="small" color="#FFFFFF" />

               ) : (

                  <Ionicons name="refresh-outline" size={19} color="#FFFFFF" />

               )}

               <Text style={styles.refreshOrdersText}>{cargandoPedidos ? 'Actualizando pedidos...' : 'Actualizar pedidos'}</Text>

            </TouchableOpacity>

            {!!errorPedidos && (

               <View style={styles.emptyCard}>

                  <Ionicons name="alert-circle-outline" size={38} color="#D9433A" />

                  <Text style={styles.emptyTitle}>No se pudieron cargar los pedidos</Text>

                  <Text style={styles.mutedCenter}>{errorPedidos}</Text>

                  <Text style={styles.mutedSmall}>Revisa la consola de Expo para ver la respuesta completa de PHP.</Text>

               </View>

            )}

            {cargandoPedidos && pedidos.length === 0 ? (

               <ActivityIndicator size="large" color="#E87522" style={styles.ordersLoading} />

            ) : pedidos.length === 0 && !errorPedidos ? (

               <View style={styles.emptyCard}>

                  <Ionicons name="receipt-outline" size={48} color="#E87522" />

                  <Text style={styles.emptyTitle}>No hay pedidos todavía</Text>

                  <Text style={styles.mutedCenter}>

                     Cuando los alumnos realicen pedidos en tu cafetería, apareceran aqui­.

                  </Text>

               </View>

            ) : (

               <>

                  {pendientes.length > 0 && (

                     <>

                        <Text style={styles.orderSectionTitle}>Pedidos pendientes</Text>

                        {pendientes.map(renderPedido)}

                     </>

                  )}

                  {aceptados.length > 0 && (

                     <>

                        <Text style={styles.orderSectionTitle}>Pedidos aceptados</Text>

                        {aceptados.map(renderPedido)}

                     </>

                  )}

                  {preparacion.length > 0 && (

                     <>

                        <Text style={styles.orderSectionTitle}>En preparación</Text>

                        {preparacion.map(renderPedido)}

                     </>

                  )}

                  {listos.length > 0 && (

                     <>

                        <Text style={styles.orderSectionTitle}>Listos para recoger</Text>

                        {listos.map(renderPedido)}

                     </>

                  )}

                  {finalizados.length > 0 && (

                     <>

                        <Text style={styles.orderSectionTitle}>Historial</Text>

                        {finalizados.map(renderPedido)}

                     </>

                  )}

               </>

            )}

         </>

      );

   };

   const renderVentas = () => {

      const completados = pedidos.filter(p => p.estado === 'completado');

      const efectivo = completados.filter(p => String(p.metodo_pago || '').toLowerCase().includes('efectivo'));

      const tarjeta = completados.filter(p => String(p.metodo_pago || '').toLowerCase().includes('tarjeta'));

      const totalGrupo = (lista: Pedido[]) => lista.reduce((suma, pedido) => suma + Number(pedido.total || 0), 0);

      const totalEfectivo = totalGrupo(efectivo);

      const totalTarjeta = totalGrupo(tarjeta);

      const totalVentas = totalEfectivo + totalTarjeta;

      return (

         <>

            <View style={styles.pageHeading}>

               <Text style={styles.pageTitle}>Ventas</Text>

               <Text style={styles.muted}>Resumen de pedidos entregados, separado por método de pago.</Text>

            </View>

            <View style={styles.orderSummary}>

               <View style={styles.orderSummaryItem}>

                  <Text style={styles.orderSummaryNumber}>{completados.length}</Text>

                  <Text style={styles.orderSummaryLabel}>Ventas realizadas</Text>

               </View>

               <View style={styles.orderSummaryItem}>

                  <Text style={styles.orderSummaryNumber}>${totalVentas.toFixed(2)}</Text>

                  <Text style={styles.orderSummaryLabel}>Total vendido</Text>

               </View>

            </View>

            <View style={styles.quickCard}>

               <View style={[styles.quickIcon, { backgroundColor: '#E7F5EA' }]}>

                  <Ionicons name="cash-outline" size={25} color="#159653" />

               </View>

               <View style={styles.quickInfo}>

                  <Text style={styles.quickTitle}>Efectivo</Text>

                  <Text style={styles.mutedSmall}>{efectivo.length} pedidos completados</Text>

               </View>

               <Text style={{ fontWeight: '900', color: '#159653', fontSize: 17 }}>${totalEfectivo.toFixed(2)}</Text>

            </View>

            <View style={styles.quickCard}>

               <View style={[styles.quickIcon, { backgroundColor: '#EAF3FF' }]}>

                  <Ionicons name="card-outline" size={25} color="#2874C8" />

               </View>

               <View style={styles.quickInfo}>

                  <Text style={styles.quickTitle}>Tarjeta</Text>

                  <Text style={styles.mutedSmall}>{tarjeta.length} pedidos completados</Text>

               </View>

               <Text style={{ fontWeight: '900', color: '#2874C8', fontSize: 17 }}>${totalTarjeta.toFixed(2)}</Text>

            </View>

            <Text style={styles.mutedSmall}>Solo se contabilizan pedidos que el alumno confirma como completados. Los pedidos pendientes o cancelados no se consideran ventas.</Text>

            <TouchableOpacity

               style={[styles.refreshOrdersButton, cargandoPedidos && { opacity: 0.65 }]}

               onPress={() => cargarPedidos(true, true)}

               disabled={cargandoPedidos}

               activeOpacity={0.8}

            >

               {cargandoPedidos ? (

                  <ActivityIndicator size="small" color="#FFFFFF" />

               ) : (

                  <Ionicons name="refresh-outline" size={19} color="#FFFFFF" />

               )}

               <Text style={styles.refreshOrdersText}>{cargandoPedidos ? 'Actualizando ventas...' : 'Actualizar ventas'}</Text>

            </TouchableOpacity>

         </>

      );

   };

   const renderAjustes = () => (

      <>

         <View style={styles.pageHeading}>

            <Text style={styles.pageTitle}>Ajustes</Text>

            <Text style={styles.muted}>Configuración de tu cuenta.</Text>

         </View>

         <View style={styles.quickCard}>

            <View style={[styles.quickIcon, styles.orangeIcon]}>

               <Ionicons name="person-outline" size={23} color="#E87522" />

            </View>

            <View style={styles.quickInfo}>

               <Text style={styles.quickTitle}>{nombre}</Text>

               <Text style={styles.mutedSmall}>Cuenta de cafetería</Text>

            </View>

         </View>

         <TouchableOpacity style={styles.logoutButton} onPress={cerrarSesion} activeOpacity={0.8}>

            <Ionicons name="log-out-outline" size={21} color="#D9433A" />

            <Text style={styles.logoutText}>Cerrar sesión</Text>

         </TouchableOpacity>

      </>

   );

   const tabs: { id: Seccion; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [

      { id: 'inicio', label: 'Inicio', icon: 'grid-outline' },

      { id: 'pedidos', label: 'Pedidos', icon: 'receipt-outline' },

      { id: 'productos', label: 'Productos', icon: 'restaurant-outline' },

      { id: 'ventas', label: 'Ventas', icon: 'cash-outline' },

      { id: 'ajustes', label: 'Ajustes', icon: 'settings-outline' },

   ];

   return (

      <>

      <Modal

         visible={modalMotivoVisible}

         transparent

         animationType="fade"

         onRequestClose={cerrarModalMotivos}

      >

         <View style={{ flex: 1, backgroundColor: 'rgba(30,20,10,0.58)', justifyContent: 'center', padding: 22 }}>

            <View style={{ backgroundColor: '#FFF8F0', borderRadius: 20, padding: 20, maxHeight: '85%' }}>

               <Text style={{ color: '#38291E', fontSize: 20, fontWeight: '900' }}>Motivo de cancelación</Text>

               <Text style={{ color: '#817264', fontSize: 13, marginTop: 6, marginBottom: 15 }}>

                  Selecciona de la lista el motivo por el que cancelarás el pedido.

               </Text>

               <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                  {motivosCancelacion.map((motivo) => {

                     const seleccionado = motivoSeleccionado === motivo;

                     return (

                        <TouchableOpacity

                           key={motivo}

                           onPress={() => setMotivoSeleccionado(motivo)}

                           activeOpacity={0.8}

                           style={{

                              flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 9,

                              borderRadius: 12, borderWidth: 1.5,

                              borderColor: seleccionado ? '#E87522' : '#EADBCB',

                              backgroundColor: seleccionado ? '#FFF0DF' : '#FFFFFF',

                           }}

                        >

                           <Ionicons

                              name={seleccionado ? 'radio-button-on' : 'radio-button-off'}

                              size={21}

                              color={seleccionado ? '#E87522' : '#A18B70'}

                           />

                           <Text style={{ color: '#38291E', fontSize: 14, fontWeight: seleccionado ? '800' : '600', marginLeft: 10, flex: 1 }}>

                              {motivo}

                           </Text>

                        </TouchableOpacity>

                     );

                  })}

               </ScrollView>

               <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>

                  <TouchableOpacity

                     onPress={cerrarModalMotivos}

                     disabled={procesandoCancelacion}

                     activeOpacity={0.8}

                     style={{ flex: 1, paddingVertical: 13, borderRadius: 11, borderWidth: 1, borderColor: '#D8C8B7', alignItems: 'center', backgroundColor: '#FFFFFF' }}

                  >

                     <Text style={{ color: '#6E5845', fontWeight: '800' }}>Cancelar</Text>

                  </TouchableOpacity>

                  <TouchableOpacity

                     onPress={confirmarCancelacion}

                     disabled={!motivoSeleccionado || procesandoCancelacion}

                     activeOpacity={0.8}

                     style={{ flex: 1, paddingVertical: 13, borderRadius: 11, alignItems: 'center', backgroundColor: !motivoSeleccionado || procesandoCancelacion ? '#D9B99E' : '#D9433A' }}

                  >

                     {procesandoCancelacion

                        ? <ActivityIndicator color="#FFFFFF" />

                        : <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Confirmar cancelación</Text>}

                  </TouchableOpacity>

               </View>

            </View>

         </View>

      </Modal>

      <Modal visible={!!productoEditando || creandoNuevo} transparent animationType="slide" onRequestClose={() => { setProductoEditando(null); setCreandoNuevo(false); setEditImagen(null); }}>

         <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(30,20,10,0.55)', justifyContent: 'center', padding: 18 }}>

            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: '92%', backgroundColor: '#FFF8F0', borderRadius: 22 }} contentContainerStyle={{ padding: 20, gap: 12 }}>

               <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>

                  <Text style={{ fontSize: 21, fontWeight: '900', color: '#38291E' }}>{creandoNuevo ? 'Agregar producto' : 'Editar publicación'}</Text>

                  <TouchableOpacity onPress={() => { setProductoEditando(null); setCreandoNuevo(false); setEditImagen(null); }}><Ionicons name="close-circle" size={28} color="#A18B70" /></TouchableOpacity>

               </View>

               <Text style={{ color: '#817264', fontSize: 12 }}>Completa la información que verán los alumnos.</Text>

               <TextInput value={editNombre} onChangeText={setEditNombre} placeholder="Título del producto" style={estiloCampo} placeholderTextColor="#A18B70" />

               <TextInput value={editDescripcion} onChangeText={setEditDescripcion} placeholder="Descripción" multiline textAlignVertical="top" style={[estiloCampo, { minHeight: 88 }]} placeholderTextColor="#A18B70" />

               <TextInput value={editPrecio} onChangeText={setEditPrecio} placeholder="Precio" keyboardType="decimal-pad" style={estiloCampo} placeholderTextColor="#A18B70" />

               <Text style={{ color: '#38291E', fontWeight: '900' }}>Tipo de publicación</Text>

               <View style={{ flexDirection: 'row', gap: 8 }}>

                  {(['Alimento', 'Bebida', 'Botana'] as CategoriaProducto[]).map(cat => (

                     <TouchableOpacity key={cat} onPress={() => setEditCategoria(cat)} style={{ flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center', backgroundColor: editCategoria === cat ? '#E87522' : '#F1E5D8' }}>

                        <Text style={{ color: editCategoria === cat ? '#FFFFFF' : '#6E5845', fontWeight: '800', fontSize: 12 }}>{cat}</Text>

                     </TouchableOpacity>

                  ))}

               </View>

               <TouchableOpacity onPress={tomarFotoProducto} style={{ borderWidth: 1, borderColor: '#E87522', borderStyle: 'dashed', borderRadius: 13, padding: 13, alignItems: 'center', gap: 8 }}>

                  {editImagen ? <Image source={{ uri: editImagen.uri }} style={{ width: 150, height: 115, borderRadius: 10 }} /> : productoEditando?.imagen ? <Image source={{ uri: obtenerUrlImagen(productoEditando.imagen) }} style={{ width: 150, height: 115, borderRadius: 10 }} /> : <Ionicons name="camera-outline" size={34} color="#E87522" />}

                  <Text style={{ color: '#B95C16', fontWeight: '900' }}>{editImagen ? 'Foto nueva seleccionada' : 'Tomar foto con la cámara'}</Text>

               </TouchableOpacity>

               <TouchableOpacity disabled={guardandoProducto} onPress={creandoNuevo ? guardarNuevoProducto : guardarEdicionProducto} style={{ backgroundColor: '#E87522', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 4 }}>

                  {guardandoProducto ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>{creandoNuevo ? 'Publicar producto' : 'Guardar cambios'}</Text>}

               </TouchableOpacity>

               <TouchableOpacity disabled={guardandoProducto} onPress={() => { setProductoEditando(null); setCreandoNuevo(false); setEditImagen(null); }} style={{ padding: 12, alignItems: 'center' }}>

                  <Text style={{ color: '#817264', fontWeight: '800' }}>Cancelar</Text>

               </TouchableOpacity>

            </ScrollView>

         </KeyboardAvoidingView>

      </Modal>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>

         <View style={styles.header}>

            <View>

               <Text style={styles.brand}>Hambrea2</Text>

               <Text style={styles.headerSubtitle}>ADMINISTRACIÓN DE CAFETERÍA</Text>

            </View>

         </View>

         <ScrollView

            style={styles.scroll}

            contentContainerStyle={styles.content}

            refreshControl={seccion === 'pedidos' ? undefined : (

               <RefreshControl

                  refreshing={actualizando}

                  onRefresh={() => cargarDatos(true)}

                  tintColor="#E87522"

                  colors={['#E87522']}

               />

            )}

            showsVerticalScrollIndicator={false}

         >

            {cargando ? (

               <View style={styles.loading}>

                  <ActivityIndicator size="large" color="#E87522" />

                  <Text style={styles.muted}>Cargando cafetería...</Text>

               </View>

            ) : (

               <>

                  {seccion === 'inicio' && renderInicio()}

                  {seccion === 'productos' && renderProductos('consulta')}

                  {seccion === 'editar' && renderProductos('editar')}

                  {seccion === 'eliminar' && renderProductos('eliminar')}

                  {seccion === 'pedidos' && renderPedidos()}

                  {seccion === 'ventas' && renderVentas()}

                  {seccion === 'ajustes' && renderAjustes()}

               </>

            )}

         </ScrollView>

         <View style={styles.bottomBar}>

            {tabs.map(tab => {

               const activo = seccion === tab.id;

               return (

                  <TouchableOpacity

                     key={tab.id}

                     style={styles.tab}

                     onPress={() => cambiarSeccion(tab.id)}

                     activeOpacity={0.75}

                  >

                     <Ionicons name={tab.icon} size={23} color={activo ? '#E87522' : '#938778'} />

                     <Text style={[styles.tabLabel, activo && styles.tabLabelActive]}>{tab.label}</Text>

                  </TouchableOpacity>

               );

            })}

         </View>

      </SafeAreaView>

      </>

   );

}

const estiloCampo = {

   backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EADBCB', borderRadius: 11,

   paddingHorizontal: 13, paddingVertical: 12, color: '#38291E', fontSize: 14,

};
