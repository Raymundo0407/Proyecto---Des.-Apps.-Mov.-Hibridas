import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {

  View,

  Text,

  ScrollView,

  TouchableOpacity,

  ActivityIndicator,

  Alert,

  RefreshControl,

  LayoutAnimation,

  Platform,

  useWindowDimensions,

} from 'react-native';

import { StatusBar } from 'expo-status-bar';

import { Accelerometer } from 'expo-sensors';

import { Ionicons } from '@expo/vector-icons';

import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRouter } from 'expo-router';

import { getApiUrl, getApiUrlCache } from '../services/api';

import { styles } from '../styles/alumno.styles';

import { useTheme } from '../context/ThemeContext';

import Navbar from '../components/alumno/Navbar';

import Hero from '../components/alumno/Hero';

import ProductCard from '../components/alumno/ProductCard';

import BottomNavigation from '../components/alumno/BottomNavigation';

import CartModal from '../components/alumno/CartModal';

import MisPedidosModal from '../components/alumno/MisPedidosModal';

import ProfileModal from '../components/alumno/ProfileModal';

type Producto = {

  id: number | string;

  nombre: string;

  descripcion?: string;

  categoria?: string;

  precio: number;

  imagen?: string;

};

type ProductoCarrito = Producto & {

  cantidad: number;

};

type EstadoTienda = 'abierto' | 'cerrado' | 'desconocido';

export default function AlumnoScreen() {

  const router = useRouter();

  const { isDark, colors } = useTheme();

const { width } = useWindowDimensions();

  const esEscritorio = width >= 1000;

  const esTablet = width >= 650 && width < 1000;

  const [nombre, setNombre] = useState('');

  const [matricula, setMatricula] = useState('');

  const [universidad, setUniversidad] = useState('');

  const [usuarioId, setUsuarioId] = useState('');

  const [productos, setProductos] = useState<Producto[]>([]);

  const productosRef = useRef<Producto[]>([]);

  const actualizandoRef = useRef(false);

  const consultandoEstadoRef = useRef(false);

  const temporizadorProductosRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [productosNuevos, setProductosNuevos] = useState<string[]>([]);

  const [mensajeProductos, setMensajeProductos] = useState('');

  const [mostrarAvisoProductos, setMostrarAvisoProductos] = useState(false);

  const [cargando, setCargando] = useState(true);

  const [actualizando, setActualizando] = useState(false);

  const [errorProductos, setErrorProductos] = useState('');

  const [estadoTienda, setEstadoTienda] =

    useState<EstadoTienda>('desconocido');

  // Aviso temporal cuando cambia el estado de la tienda.

  const [mostrarAvisoEstado, setMostrarAvisoEstado] = useState(false);

  const estadoAnteriorRef = useRef<EstadoTienda | null>(null);

  const temporizadorAvisoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [carritoVisible, setCarritoVisible] = useState(false);

  const [pedidosVisible, setPedidosVisible] = useState(false);

  const [perfilVisible, setPerfilVisible] = useState(false);

  const [carrito, setCarrito] = useState<ProductoCarrito[]>([]);

  const [metodoPago, setMetodoPago] = useState<'1' | '2'>('1');

  // Evita envíos simultáneos y conserva la misma clave al reintentar.

  const [procesandoPedido, setProcesandoPedido] = useState(false);

  const [repitiendoPedido, setRepitiendoPedido] = useState(false);

  const pedidoEnProcesoRef = useRef(false);

  const solicitudPedidoRef = useRef<{

    fingerprint: string;

    id: string;

  } | null>(null);

  const [numeroTarjeta, setNumeroTarjeta] = useState('');

  const [nombreTarjeta, setNombreTarjeta] = useState('');

  const [fechaTarjeta, setFechaTarjeta] = useState('');

  const [cvv, setCvv] = useState('');

  const cantidadTotal = useMemo(

    () => carrito.reduce((total, producto) => total + producto.cantidad, 0),

    [carrito]

  );

  const total = useMemo(

    () =>

      carrito.reduce(

        (suma, producto) => suma + producto.precio * producto.cantidad,

        0

      ),

    [carrito]

  );

  useEffect(() => {

    async function cargarSesion() {

      try {

        const datos = await AsyncStorage.multiGet([

          'nombreUsuario',

          'matriculaUsuario',

          'universidadUsuario',

          'usuario_id',

          'rolUsuario',

        ]);

        const valores = Object.fromEntries(datos);

        if (valores.rolUsuario !== 'alumno') {

          Alert.alert('Sesión no válida', 'Inicia sesión como alumno.', [

            { text: 'Aceptar', onPress: () => router.replace('/') },

          ]);

          return;

        }

        setNombre(valores.nombreUsuario || 'Alumno');

        setMatricula(valores.matriculaUsuario || '');

const universidadGuardada = String(valores.universidadUsuario || '')

          .replace(/TecnolÃ³gico/gi, 'Tecnológico')

          .replace(/Tecnologico/gi, 'Tecnológico')

          .replace(/CancÃºn/gi, 'Cancún')

          .replace(/Cancun/gi, 'Cancún')

          .replace(/\bte\s+tecnol[oó]gico\b/gi, 'Tecnológico')

          .replace(/\s+/g, ' ')

          .trim();

        setUniversidad(

          universidadGuardada || 'Instituto Tecnológico de Cancún'

        );

        setUsuarioId(valores.usuario_id || '');

      } catch (error) {

        console.error('Error al cargar sesion:', error);

      }

    }

    cargarSesion();

  }, [router]);

  // Cargar productos desde PHP.

  const cargarProductos = useCallback(async (manual = false, detectarNuevos = false) => {

    if (actualizandoRef.current) return;

    actualizandoRef.current = true;

    if (manual) {

      setActualizando(true);

    } else {

      setCargando(true);

    }

    try {

      setErrorProductos('');

      const token = await AsyncStorage.getItem('tokenUsuario');

      if (!token) {

        throw new Error('No se encontró el token de sesión.');

      }

      const respuesta = await fetch(

        `${await getApiUrl()}obtener_productos.php?t=${Date.now()}`,

        {

          method: 'GET',

          headers: {

            Authorization: `Bearer ${token}`,

            Accept: 'application/json',

          },

        }

      );

      const texto = await respuesta.text();

      let datos: any;

      try {

        datos = JSON.parse(texto.replace(/^\uFEFF/, '').trim());

      } catch {

        throw new Error(

          `El servidor no devolvió JSON válido. Respuesta: ${texto.slice(0, 150)}`

        );

      }

      if (!respuesta.ok) {

        throw new Error(datos.message || `Error HTTP ${respuesta.status}`);

      }

      if (!Array.isArray(datos)) {

        throw new Error(

          datos.message || 'La respuesta de productos no es una lista.'

        );

      }

      const lista: Producto[] = datos.map((producto: any) => ({

        id: producto.id,

        nombre: String(producto.nombre || 'Producto'),

        descripcion: producto.descripcion || '',

        categoria: producto.categoria || '',

        precio: Number(producto.precio) || 0,

        imagen: producto.imagen || '',

      }));

      if (detectarNuevos) {

        const idsAnteriores = new Set(

          productosRef.current.map((producto) => String(producto.id))

        );

        const nuevos = productosRef.current.length

          ? lista.filter((producto) => !idsAnteriores.has(String(producto.id)))

          : [];

        if (nuevos.length > 0) {

          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

          setProductosNuevos(nuevos.map((producto) => String(producto.id)));

          const nombresNuevos = nuevos

            .slice(0, 3)

            .map((producto) => producto.nombre)

            .join(', ');

          setMensajeProductos(

            `¡Hay ${nuevos.length} producto${nuevos.length === 1 ? '' : 's'} nuevo${nuevos.length === 1 ? '' : 's'}! ${nombresNuevos}${nuevos.length > 3 ? ' y más' : ''}.`

          );

          setMostrarAvisoProductos(true);

          if (temporizadorProductosRef.current) {

            clearTimeout(temporizadorProductosRef.current);

          }

          temporizadorProductosRef.current = setTimeout(() => {

            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

            setMostrarAvisoProductos(false);

            setProductosNuevos([]);

            temporizadorProductosRef.current = null;

          }, 3500);

        } else {

          // No mostrar avisos cuando el catálogo se actualiza sin productos nuevos.

          setMostrarAvisoProductos(false);

          setProductosNuevos([]);

          if (temporizadorProductosRef.current) {

            clearTimeout(temporizadorProductosRef.current);

            temporizadorProductosRef.current = null;

          }

        }

      }

      // Reutilizar los objetos que no cambiaron evita volver a renderizar

      // todas las tarjetas cuando el servidor devuelve el mismo catálogo.

      const anterioresPorId = new Map(

        productosRef.current.map((producto) => [String(producto.id), producto])

      );

      let huboCambios = productosRef.current.length !== lista.length;

      const listaOptimizada = lista.map((producto, indice) => {

        if (String(productosRef.current[indice]?.id) !== String(producto.id)) {

          huboCambios = true;

        }

        const anterior = anterioresPorId.get(String(producto.id));

        if (

          anterior &&

          anterior.nombre === producto.nombre &&

          anterior.descripcion === producto.descripcion &&

          anterior.categoria === producto.categoria &&

          anterior.precio === producto.precio &&

          anterior.imagen === producto.imagen

        ) {

          return anterior;

        }

        huboCambios = true;

        return producto;

      });

      productosRef.current = listaOptimizada;

      if (huboCambios) {

        setProductos(listaOptimizada);

      }

    } catch (error: any) {

      console.error('Error al cargar productos:', error);

      setErrorProductos(

        error.message || 'No fue posible cargar los productos.'

      );

      // Los errores se muestran en el área del catálogo, no como aviso flotante.

    } finally {

      actualizandoRef.current = false;

      setCargando(false);

      setActualizando(false);

    }

  }, []);

  // Consultar el estado real de la tienda.

  const consultarEstadoTienda = useCallback(async () => {

    if (consultandoEstadoRef.current) return;

    consultandoEstadoRef.current = true;

    try {

      const respuesta = await fetch(

        `${await getApiUrl()}obtener_estado_tienda.php?t=${Date.now()}`,

        {

          method: 'GET',

          headers: {

            Accept: 'application/json',

          },

        }

      );

      const texto = await respuesta.text();

      let datos: any;

      try {

        datos = JSON.parse(texto.replace(/^\uFEFF/, '').trim());

      } catch {

        throw new Error(

          `Respuesta no válida del servidor: ${texto.slice(0, 150)}`

        );

      }

      if (!respuesta.ok || datos.success !== true) {

        throw new Error(

          datos.message || `Error HTTP ${respuesta.status}`

        );

      }

      const estado = String(datos.estado || '')

        .trim()

        .toLowerCase();

      let nuevoEstado: EstadoTienda;

      if (

        estado === 'abierto' ||

        estado === 'abierta' ||

        estado === '1' ||

        estado === 'true'

      ) {

        nuevoEstado = 'abierto';

      } else if (

        estado === 'cerrado' ||

        estado === 'cerrada' ||

        estado === '0' ||

        estado === 'false'

      ) {

        nuevoEstado = 'cerrado';

      } else {

        throw new Error(

          `El servidor devolvió un estado desconocido: "${estado}"`

        );

      }

      // Mostrar el aviso solamente si el estado cambió.

      if (

        estadoAnteriorRef.current !== null &&

        estadoAnteriorRef.current !== nuevoEstado

      ) {

        setMostrarAvisoEstado(true);

        // Reiniciar el temporizador si ocurre otro cambio.

        if (temporizadorAvisoRef.current) {

          clearTimeout(temporizadorAvisoRef.current);

        }

        // Ocultar el aviso después de 3 segundos.

        temporizadorAvisoRef.current = setTimeout(() => {

          setMostrarAvisoEstado(false);

          temporizadorAvisoRef.current = null;

        }, 3000);

      }

      estadoAnteriorRef.current = nuevoEstado;

      setEstadoTienda(nuevoEstado);

    } catch (error: any) {

      console.error('Error al consultar estado de tienda:', error);

      setEstadoTienda('desconocido');

    } finally {

      consultandoEstadoRef.current = false;

    }

  }, []);

  // Consultar el estado al iniciar y después cada 30 segundos.

  useEffect(() => {

    cargarProductos();

    consultarEstadoTienda();

    const intervalo = setInterval(() => {

      consultarEstadoTienda();

    }, 5000);

    return () => clearInterval(intervalo);

  }, [cargarProductos, consultarEstadoTienda]);

  // Detectar una sacudida del teléfono para actualizar el catálogo.

  useEffect(() => {

    if (Platform.OS === 'web') return;

    let movimientoAnterior: { x: number; y: number; z: number } | null = null;

    let ultimoDisparo = 0;

    Accelerometer.setUpdateInterval(100);

    const suscripcion = Accelerometer.addListener(({ x, y, z }) => {

      if (movimientoAnterior) {

        const cambio =

          Math.abs(x - movimientoAnterior.x) +

          Math.abs(y - movimientoAnterior.y) +

          Math.abs(z - movimientoAnterior.z);

        const ahora = Date.now();

        if (

          cambio > 1.25 &&

          ahora - ultimoDisparo > 1500 &&

          !actualizandoRef.current

        ) {

          ultimoDisparo = ahora;

          cargarProductos(true, true);

        }

      }

      movimientoAnterior = { x, y, z };

    });

    return () => suscripcion.remove();

  }, [cargarProductos]);

  // Limpiar los temporizadores cuando se desmonta la pantalla.

  useEffect(() => {

    return () => {

      if (temporizadorAvisoRef.current) {

        clearTimeout(temporizadorAvisoRef.current);

      }

      if (temporizadorProductosRef.current) {

        clearTimeout(temporizadorProductosRef.current);

      }

    };

  }, []);

  // Convertir la ruta de imagen de PHP a una URL completa.

  const obtenerUrlImagen = useCallback((imagen?: string): string | undefined => {

    if (!imagen) return undefined;

    const rutaImagen = String(imagen).trim();

    if (!rutaImagen) return undefined;

    // Si PHP ya devuelve una URL completa, se utiliza directamente.

    if (rutaImagen.startsWith('http://') || rutaImagen.startsWith('https://')) {

      return rutaImagen;

    }

    // API_URL termina en /API/; las imágenes se sirven desde la carpeta

    // pública del proyecto, por eso se elimina el segmento API.

    const base = getApiUrlCache().replace(/API\/?$/i, '').replace(/\/$/, '');

    const ruta = rutaImagen.replace(/^\/+/, '');

    return `${base}/${ruta}`;

  }, []);

  // Agregar producto.

  const agregarProducto = useCallback((producto: Producto) => {

    if (estadoTienda !== 'abierto') {

      Alert.alert(

        'Tienda no disponible',

        estadoTienda === 'cerrado'

          ? 'La tienda está cerrada. No se pueden realizar pedidos.'

          : 'No se pudo verificar si la tienda está abierta. Inténtalo nuevamente.'

      );

      return;

    }

    setCarrito((actual) => {

      const existente = actual.find(

        (item) => String(item.id) === String(producto.id)

      );

      if (existente) {

        return actual.map((item) =>

          String(item.id) === String(producto.id)

            ? { ...item, cantidad: item.cantidad + 1 }

            : item

        );

      }

      return [...actual, { ...producto, cantidad: 1 }];

    });

  }, [estadoTienda]);

  const cambiarCantidad = useCallback((id: number | string, cambio: number) => {

    setCarrito((actual) =>

      actual

        .map((producto) =>

          String(producto.id) === String(id)

            ? { ...producto, cantidad: producto.cantidad + cambio }

            : producto

        )

        .filter((producto) => producto.cantidad > 0)

    );

  }, []);

  const eliminarProducto = useCallback((id: number | string) => {

    setCarrito((actual) =>

      actual.filter((producto) => String(producto.id) !== String(id))

    );

  }, []);

  // Recuperar la última orden y cargar sus productos actuales en el carrito.

  async function repetirUltimaOrden() {

    if (repitiendoPedido || procesandoPedido) return;

    const cargarOrden = async () => {

      setRepitiendoPedido(true);

      try {

        const token = await AsyncStorage.getItem('tokenUsuario');

        if (!token) {

          throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');

        }

        const respuesta = await fetch(

          `${await getApiUrl()}obtener_pedidos.php?t=${Date.now()}`,

          {

            method: 'GET',

            headers: {

              Authorization: `Bearer ${token}`,

              Accept: 'application/json',

            },

          }

        );

        const texto = await respuesta.text();

        let pedidos: any;

        try {

          pedidos = JSON.parse(texto.replace(/^\uFEFF/, '').trim());

        } catch {

          throw new Error('El servidor devolvió una respuesta no válida.');

        }

        if (!respuesta.ok || !Array.isArray(pedidos)) {

          throw new Error(

            pedidos?.message || 'No se pudieron consultar tus pedidos.'

          );

        }

        // obtener_pedidos.php ya ordena los pedidos del más reciente al más antiguo.

        const ultimaOrden = pedidos.find(

          (pedido: any) =>

            Array.isArray(pedido.productos) && pedido.productos.length > 0

        );

        if (!ultimaOrden) {

          Alert.alert(

            'Sin pedidos anteriores',

            'Todavía no tienes una orden que puedas repetir.'

          );

          return;

        }

        const productosRepetidos: ProductoCarrito[] = [];

        const productosNoDisponibles: string[] = [];

        for (const detalle of ultimaOrden.productos) {

          const productoActual = productos.find(

            (producto) => String(producto.id) === String(detalle.id)

          );

          const cantidad = Number(detalle.cantidad);

          if (!productoActual || !Number.isFinite(cantidad) || cantidad <= 0) {

            productosNoDisponibles.push(

              String(detalle.nombre || 'Producto')

            );

            continue;

          }

          const existente = productosRepetidos.find(

            (producto) => String(producto.id) === String(productoActual.id)

          );

          if (existente) {

            existente.cantidad += cantidad;

          } else {

            productosRepetidos.push({

              ...productoActual,

              cantidad: Math.floor(cantidad),

            });

          }

        }

        if (productosRepetidos.length === 0) {

          Alert.alert(

            'Productos no disponibles',

            'Ninguno de los productos de tu última orden está disponible actualmente.'

          );

          return;

        }

        setCarrito(productosRepetidos);

        setMetodoPago('1');

        setNumeroTarjeta('');

        setNombreTarjeta('');

        setFechaTarjeta('');

        setCvv('');

        solicitudPedidoRef.current = null;

        const mensaje = productosNoDisponibles.length

          ? `Se cargó tu última orden. ${productosNoDisponibles.join(', ')}.`

          : 'Los productos de tu última orden se agregaron al carrito. Revisa las cantidades y el total antes de realizar el pedido.';

        Alert.alert('Orden recuperada', mensaje);

      } catch (error: any) {

        console.error('Error al repetir la última orden:', error);

        Alert.alert(

          'No se pudo repetir la orden',

          error.message || 'Ocurrió un error al consultar tus pedidos.'

        );

      } finally {

        setRepitiendoPedido(false);

      }

    };

    if (carrito.length > 0) {

      Alert.alert(

        'Reemplazar carrito',

        'Se reemplazarán los productos actuales por los de tu última orden. ¿Deseas continuar?',

        [

          { text: 'Cancelar', style: 'cancel' },

          { text: 'Continuar', onPress: cargarOrden },

        ]

      );

    } else {

      await cargarOrden();

    }

  }

  function formatearFechaTarjeta(valor: string) {

    const limpio = valor.replace(/\D/g, '').slice(0, 4);

    if (limpio.length <= 2) return limpio;

    return `${limpio.slice(0, 2)}/${limpio.slice(2)}`;

  }

  // Enviar el pedido al servidor sin generar pedidos duplicados.

  async function crearPedido() {

    // El ref bloquea inmediatamente un segundo clic, incluso antes del siguiente render.

    if (pedidoEnProcesoRef.current) return;

    if (carrito.length === 0) {

      Alert.alert('Carrito vacío', 'Agrega productos antes de continuar.');

      return;

    }

    if (estadoTienda !== 'abierto') {

      Alert.alert(

        'Tienda no disponible',

        'No se puede realizar el pedido porque la tienda no está confirmada como abierta.'

      );

      return;

    }

    if (metodoPago === '2') {

      if (

        numeroTarjeta.replace(/\s/g, '').length !== 16 ||

        !nombreTarjeta.trim() ||

        fechaTarjeta.length !== 5 ||

        cvv.length !== 3

      ) {

        Alert.alert(

          'Datos incompletos',

          'Completa los datos solicitados de la tarjeta.'

        );

        return;

      }

    }

    // Una clave corresponde a una combinación concreta de carrito y método de pago.

    // Si se reintenta exactamente el mismo pedido, se reutiliza la clave.

    const fingerprint = JSON.stringify({

      metodo_pago_id: Number(metodoPago),

      productos: carrito

        .map((producto) => ({

          id: String(producto.id),

          cantidad: producto.cantidad,

        }))

        .sort((a, b) => a.id.localeCompare(b.id)),

    });

    if (

      !solicitudPedidoRef.current ||

      solicitudPedidoRef.current.fingerprint !== fingerprint

    ) {

      solicitudPedidoRef.current = {

        fingerprint,

        id: `pedido_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`,

      };

    }

    const solicitud_id = solicitudPedidoRef.current.id;

    pedidoEnProcesoRef.current = true;

    setProcesandoPedido(true);

    try {

      const token = await AsyncStorage.getItem('tokenUsuario');

      if (!token) {

        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');

      }

      const respuesta = await fetch(`${await getApiUrl()}crear_pedido.php`, {

        method: 'POST',

        headers: {

          'Content-Type': 'application/json',

          Authorization: `Bearer ${token}`,

          Accept: 'application/json',

        },

        body: JSON.stringify({

          solicitud_id,

          metodo_pago_id: Number(metodoPago),

          productos: carrito.map((producto) => ({

            id: producto.id,

            cantidad: producto.cantidad,

          })),

        }),

      });

      const texto = await respuesta.text();

      let datos: any;

      try {

        datos = JSON.parse(texto.replace(/^\uFEFF/, '').trim());

      } catch {

        throw new Error(

          `El servidor no devolvió JSON válido. Respuesta: ${texto.slice(0, 150)}`

        );

      }

      if (!respuesta.ok || datos.success !== true) {

        throw new Error(

          datos.message || 'No se pudo registrar el pedido.'

        );

      }

      // Solo se elimina la clave cuando el servidor confirma el pedido.

      solicitudPedidoRef.current = null;

      setCarrito([]);

      setCarritoVisible(false);

      setNumeroTarjeta('');

      setNombreTarjeta('');

      setFechaTarjeta('');

      setCvv('');

      setMetodoPago('1');

      Alert.alert(

        '¡Pedido realizado!',

        `Tu pedido #${datos.pedido_id} fue registrado correctamente.`

      );

    } catch (error: any) {

      console.error('Error al crear pedido:', error);

      Alert.alert(

        'No se pudo realizar el pedido',

        error.message || 'Ocurrió un error al comunicarse con el servidor.'

      );

    } finally {

      pedidoEnProcesoRef.current = false;

      setProcesandoPedido(false);

    }

  }

  async function cerrarSesion() {

    try {

      await AsyncStorage.multiRemove([

        'nombreUsuario',

        'matriculaUsuario',

        'universidadUsuario',

        'usuario_id',

        'rolUsuario',

        'tokenUsuario',

      ]);

      router.replace('/');

    } catch (error) {

      console.error('Error al cerrar sesión:', error);

      Alert.alert('Error', 'No se pudo cerrar la sesión.');

    }

  }

  return (

    <SafeAreaView

      style={[styles.pantalla, { backgroundColor: colors.background }]}

      edges={['top', 'bottom']}

    >

      <StatusBar style={isDark ? 'light' : 'dark'} />

<Navbar

        esEscritorio={esEscritorio}

        universidad={universidad}

        cantidadTotal={cantidadTotal}

        abrirCarrito={() => setCarritoVisible(true)}

        abrirPedidos={() => setPedidosVisible(true)}

        abrirPerfil={() => setPerfilVisible(true)}

        cerrarSesion={cerrarSesion}

      />

      {/* AVISO TEMPORAL DE CAMBIO DE ESTADO */}

      {mostrarAvisoEstado && (

        <View

          style={[

            styles.notificacion,

            styles.notificacionSuperior,

            estadoTienda === 'abierto'

              ? styles.notificacionAbierta

              : styles.notificacionCerrada,

          ]}

        >

          <Ionicons

            name={

              estadoTienda === 'abierto'

                ? 'checkmark-circle'

                : 'close-circle'

            }

            size={22}

            color={estadoTienda === 'abierto' ? '#237b45' : '#d94848'}

          />

          <Text

            style={[

              styles.notificacionTexto,

              {

                color: estadoTienda === 'abierto' ? '#237b45' : '#d94848',

              },

            ]}

          >

            {estadoTienda === 'abierto'

              ? 'La tienda está abierta. ¡Ya puedes realizar pedidos!'

              : 'La tienda está cerrada. No se pueden realizar pedidos.'}

          </Text>

        </View>

      )}

      {mostrarAvisoProductos && (

        <View

          style={{

            marginHorizontal: 16,

            marginTop: 10,

            marginBottom: 6,

            paddingVertical: 12,

            paddingHorizontal: 14,

            borderRadius: 12,

            backgroundColor: colors.surface,

            borderWidth: 1,

            borderColor: '#ff8500',

            flexDirection: 'row',

            alignItems: 'center',

            gap: 10,

          }}

        >

          <Ionicons

            name={productosNuevos.length > 0 ? 'sparkles' : 'refresh-circle'}

            size={23}

            color="#ff8500"

          />

          <Text style={{ color: colors.text, flex: 1, fontWeight: '600' }}>

            {mensajeProductos}

          </Text>

          <TouchableOpacity

            onPress={() => {

              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

              setMostrarAvisoProductos(false);

              setProductosNuevos([]);

            }}

          >

            <Ionicons name="close" size={20} color={colors.secondaryText} />

          </TouchableOpacity>

        </View>

      )}

      <ScrollView

        style={styles.contenido}

        contentContainerStyle={

          esEscritorio

            ? styles.contenidoInterior

            : styles.contenidoMovil

        }

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl

            refreshing={actualizando}

            onRefresh={() => {

              cargarProductos(true);

              consultarEstadoTienda();

            }}

            tintColor="#ff8500"

          />

        }

      >

        {!esEscritorio && (

          <View

            style={[

              styles.tarjetaBienvenida,

              { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },

            ]}

          >

            <View style={{ flex: 1 }}>

              <Text style={[styles.universidadMovil, { color: colors.secondaryText }]}>

                {universidad}

              </Text>

              <Text style={[styles.saludoMovil, { color: colors.text }]}>

                {'¡Hola, ' + nombre + '!'}

              </Text>

            </View>

            <Ionicons

              name="person-circle"

              size={42}

              color="#ff8500"

            />

          </View>

        )}

        <Hero esEscritorio={esEscritorio} />

        <View style={styles.seccionProductos}>

          <View style={styles.tituloSeccion}>

            <View style={{ flex: 1 }}>

              <Text style={[styles.tituloProductos, { color: colors.text }]}>

                Nuestros productos

              </Text>

              <Text style={[styles.subtituloProductos, { color: colors.secondaryText }]}>

                Encuentra algo delicioso para ti.

              </Text>

            </View>

            <TouchableOpacity

              style={styles.actualizarBoton}

              onPress={() => cargarProductos(true)}

            >

              <Ionicons name="refresh" size={22} color="#ff8500" />

            </TouchableOpacity>

          </View>

          {cargando ? (

            <View style={styles.cargando}>

              <ActivityIndicator size="large" color="#ff8500" />

              <Text style={styles.textoCargando}>

                Cargando productos...

              </Text>

            </View>

          ) : errorProductos ? (

            <View style={styles.errorCaja}>

              <Ionicons

                name="cloud-offline-outline"

                size={45}

                color="#d94848"

              />

              <Text style={styles.errorTexto}>

                {errorProductos}

              </Text>

              <TouchableOpacity

                style={styles.reintentarBoton}

                onPress={() => cargarProductos()}

              >

                <Text style={styles.reintentarTexto}>

                  Intentar nuevamente

                </Text>

              </TouchableOpacity>

            </View>

          ) : productos.length === 0 ? (

            <View style={styles.vacioCaja}>

              <Ionicons

                name="fast-food-outline"

                size={55}

                color="#ff8500"

              />

              <Text style={styles.vacioTexto}>

                No hay productos disponibles por el momento.

              </Text>

            </View>

          ) : (

            <View

              style={[

                styles.productosGrid,

                esEscritorio && styles.productosGridEscritorio,

                esTablet && styles.productosGridTablet,

              ]}

            >

              {productos.map((producto) => (

                <ProductCard

                  key={String(producto.id)}

                  producto={producto}

                  imagenUrl={obtenerUrlImagen(producto.imagen)}

                  onAgregar={agregarProducto}

                  tiendaAbierta={estadoTienda === 'abierto'}

                />

              ))}

            </View>

          )}

        </View>

      </ScrollView>

      {!esEscritorio && (

        <BottomNavigation

          abrirPedidos={() => setPedidosVisible(true)}

          abrirPerfil={() => setPerfilVisible(true)}

        />

      )}

      <CartModal

        visible={carritoVisible}

        esEscritorio={esEscritorio}

        esTablet={esTablet}

        carrito={carrito}

        cantidadTotal={cantidadTotal}

        total={total}

        metodoPago={metodoPago}

        setMetodoPago={setMetodoPago}

        numeroTarjeta={numeroTarjeta}

        setNumeroTarjeta={setNumeroTarjeta}

        nombreTarjeta={nombreTarjeta}

        setNombreTarjeta={setNombreTarjeta}

        fechaTarjeta={fechaTarjeta}

        setFechaTarjeta={setFechaTarjeta}

        cvv={cvv}

        setCvv={setCvv}

        obtenerUrlImagen={obtenerUrlImagen}

        cambiarCantidad={cambiarCantidad}

        eliminarProducto={eliminarProducto}

        formatearFechaTarjeta={formatearFechaTarjeta}

        crearPedido={crearPedido}

        procesandoPedido={procesandoPedido}

        repetirUltimaOrden={repetirUltimaOrden}

        repitiendoPedido={repitiendoPedido}

        cerrar={() => setCarritoVisible(false)}

      />

      <MisPedidosModal

        visible={pedidosVisible}

        usuarioId={usuarioId}

        cerrar={() => setPedidosVisible(false)}

      />

        <ProfileModal

          visible={perfilVisible}

          nombre={nombre}

          matricula={matricula}

          universidad={universidad}

          cerrar={() => setPerfilVisible(false)}

          cerrarSesion={cerrarSesion}

        />

</SafeAreaView>

  );

}
