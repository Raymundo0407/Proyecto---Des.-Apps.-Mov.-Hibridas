
import React, { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Animated,
  Modal,
  PanResponder,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';

type ProductoPedido = {
  nombre: string;
  imagen?: string;
  cantidad: number;
  subtotal: number | string;
};

type Pedido = {
  id: number | string;
  usuario_id: number | string;
  estado: string;
  total: number | string;
  fecha: string;
  nombre?: string;
  metodo_pago?: string;
  motivo_cancelacion?: string | null;
  productos: ProductoPedido[];
};

type Props = {
  visible: boolean;
  usuarioId: string;
  cerrar: () => void;
};

function obtenerEstado(estado: string, isDark: boolean) {
  switch (estado.toLowerCase()) {
    case 'aceptado':
      return {
        titulo: 'Pedido aceptado',
        descripcion: 'La cafetería aceptó tu pedido.',
        color: isDark ? '#65d995' : '#16834a',
        fondo: isDark ? '#183b2a' : '#e7f7ed',
        icono: 'checkmark-circle' as const,
        paso: 1,
      };

    case 'en_preparacion':
      return {
        titulo: 'En preparación',
        descripcion: 'La cafetería está preparando tu pedido.',
        color: isDark ? '#65d995' : '#16834a',
        fondo: isDark ? '#183b2a' : '#e7f7ed',
        icono: 'restaurant' as const,
        paso: 1,
      };

    case 'listo':
      return {
        titulo: '¡Listo para recoger!',
        descripcion: 'Tu pedido está preparado. Desliza para confirmar que lo recogiste.',
        color: isDark ? '#65d995' : '#16834a',
        fondo: isDark ? '#183b2a' : '#e7f7ed',
        icono: 'checkmark-circle' as const,
        paso: 2,
      };

    case 'completado':
      return {
        titulo: 'Pedido completado',
        descripcion: '¡Gracias! Confirmaste que recogiste tu pedido.',
        color: isDark ? '#80baff' : '#2874c8',
        fondo: isDark ? '#1c3048' : '#eaf3ff',
        icono: 'bag-check' as const,
        paso: 3,
      };

    case 'cancelado':
      return {
        titulo: 'Pedido cancelado',
        descripcion: 'Este pedido fue cancelado por la cafetería.',
        color: isDark ? '#ff8585' : '#d94848',
        fondo: isDark ? '#452323' : '#fff0f0',
        icono: 'close-circle' as const,
        paso: 0,
      };

    default:
      return {
        titulo: 'Pedido recibido',
        descripcion: 'La cafetería recibió tu pedido. Estamos pendientes de su aceptación.',
        color: isDark ? '#ffc078' : '#d97706',
        fondo: isDark ? '#49351f' : '#fff5e6',
        icono: 'time' as const,
        paso: 0,
      };
  }
}

function formatearFecha(fecha: string) {
  if (!fecha) return 'Fecha no disponible';

  const valor = new Date(fecha.replace(' ', 'T'));

  if (Number.isNaN(valor.getTime())) return fecha;

  return valor.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function segundosParaCancelar(fecha: string, ahora: number): number {
  const normalizada = fecha.includes('T')
    ? fecha
    : fecha.replace(' ', 'T');

  const marca = new Date(normalizada).getTime();
  const transcurrido = ahora - marca;

  if (
    !Number.isFinite(marca) ||
    transcurrido < 0 ||
    transcurrido >= 60000
  ) {
    return 0;
  }

  return Math.ceil((60000 - transcurrido) / 1000);
}

function DeslizarParaCompletar({
  onComplete,
  disabled,
}: {
  onComplete: () => void;
  disabled?: boolean;
}) {
  const desplazamiento = useRef(new Animated.Value(0)).current;
  const [ancho, setAncho] = useState(280);
  const confirmado = useRef(false);
  const { isDark, colors } = useTheme();

  const MAX = Math.max(0, ancho - 54);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () =>
        !disabled && !confirmado.current,

      onMoveShouldSetPanResponder: (_, g) =>
        !disabled &&
        Math.abs(g.dx) > 5 &&
        Math.abs(g.dx) > Math.abs(g.dy),

      onPanResponderMove: (_, g) =>
        desplazamiento.setValue(
          Math.max(0, Math.min(MAX, g.dx))
        ),

      onPanResponderRelease: (_, g) => {
        if (g.dx >= MAX * 0.78) {
          confirmado.current = true;

          Animated.timing(desplazamiento, {
            toValue: MAX,
            duration: 120,
            useNativeDriver: false,
          }).start(() => onComplete());
        } else {
          Animated.spring(desplazamiento, {
            toValue: 0,
            useNativeDriver: false,
          }).start();
        }
      },

      onPanResponderTerminate: () =>
        Animated.spring(desplazamiento, {
          toValue: 0,
          useNativeDriver: false,
        }).start(),
    })
  ).current;

  useEffect(() => {
    confirmado.current = false;
    desplazamiento.setValue(0);
  }, [disabled, desplazamiento]);

  return (
    <View
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={{
        marginTop: 15,
        height: 54,
        borderRadius: 27,
        backgroundColor: disabled
          ? (isDark ? '#263b50' : '#d8e6f5')
          : (isDark ? '#493016' : '#ffeddc'),
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: isDark ? '#75491f' : '#ffd1a8',
      }}
    >
      <Text
        style={{
          textAlign: 'center',
          color: isDark ? '#ffc078' : '#a85b1a',
          fontWeight: '800',
          fontSize: 12,
        }}
      >
        Desliza para confirmar recogida
      </Text>

      <Animated.View
        {...pan.panHandlers}
        style={{
          position: 'absolute',
          left: 3,
          top: 3,
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: '#ff8500',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: desplazamiento }],
        }}
      >
        <Ionicons name="arrow-forward" size={24} color="#fff" />
      </Animated.View>
    </View>
  );
}

export default function MisPedidosModal({
  visible,
  usuarioId,
  cerrar,
}: Props) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cargando, setCargando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const [ahora, setAhora] = useState(Date.now());
  const [completando, setCompletando] = useState<string | null>(null);
  const solicitudEnCursoRef = useRef(false);
  const pedidosRef = useRef<Pedido[]>([]);

  const { colors, isDark } = useTheme();

  const cargarPedidos = useCallback(async (manual = false) => {
    if (!usuarioId || solicitudEnCursoRef.current) return;

    solicitudEnCursoRef.current = true;

    if (manual) {
      setActualizando(true);
    } else if (pedidosRef.current.length === 0) {
      setCargando(true);
    }

    try {
      setError('');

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
            'Cache-Control': 'no-cache',
          },
        }
      );

      const textoRespuesta = await respuesta.text();
      let datos: any;

      try {
        datos = JSON.parse(
          textoRespuesta.replace(/^\uFEFF/, '').trim()
        );
      } catch {
        throw new Error(
          `El servidor no devolvió JSON válido al consultar tus pedidos: ${textoRespuesta.substring(0, 250)}`
        );
      }

      if (!respuesta.ok || !Array.isArray(datos)) {
        throw new Error(
          datos?.message || 'No se pudieron consultar tus pedidos.'
        );
      }

      pedidosRef.current = datos;
      setPedidos(datos);
    } catch (e: any) {
      console.error('Error al consultar pedidos:', e);
      setError(e.message || 'No fue posible conectar con el servidor.');
    } finally {
      solicitudEnCursoRef.current = false;
      setCargando(false);
      setActualizando(false);
    }
  }, [usuarioId]);

  // Mantiene los estados sincronizados mientras el modal está abierto.
  // La consulta se realiza cada 3 segundos y no se duplican solicitudes.
  useEffect(() => {
    if (!visible || !usuarioId) return;

    let activo = true;

    const consultarPedidos = () => {
      if (activo && AppState.currentState === 'active') {
        void cargarPedidos();
      }
    };

    void cargarPedidos();

    const intervalo = setInterval(consultarPedidos, 3000);

    const suscripcionApp = AppState.addEventListener('change', (estadoApp) => {
      if (estadoApp === 'active' && activo) {
        void cargarPedidos();
      }
    });

    return () => {
      activo = false;
      clearInterval(intervalo);
      suscripcionApp.remove();
    };
  }, [visible, usuarioId, cargarPedidos]);

  useEffect(() => {
    if (!visible) return;

    const reloj = setInterval(() => setAhora(Date.now()), 1000);

    return () => clearInterval(reloj);
  }, [visible]);

  async function cancelarPedido(pedidoId: number | string) {
    Alert.alert(
      'Cancelar pedido',
      '¿Estás seguro de que deseas cancelar este pedido?',
      [
        {
          text: 'No',
          style: 'cancel',
        },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem('tokenUsuario');

              if (!token) {
                throw new Error(
                  'Tu sesión expiró. Inicia sesión nuevamente.'
                );
              }

              const respuesta = await fetch(
                `${await getApiUrl()}cancelar_pedido.php`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                  },
                  body: JSON.stringify({ pedido_id: pedidoId }),
                }
              );

              const textoRespuesta = await respuesta.text();

              console.log(
                'cancelar_pedido.php - HTTP:',
                respuesta.status
              );

              console.log(
                'cancelar_pedido.php - respuesta:',
                textoRespuesta
              );

              let datos: any;

              try {
                datos = JSON.parse(
                  textoRespuesta.replace(/^\uFEFF/, '').trim()
                );
              } catch {
                throw new Error(
                  `El servidor no devolvió JSON válido al cancelar. Respuesta: ${textoRespuesta.substring(0, 250)}`
                );
              }

              if (!respuesta.ok || datos?.success !== true) {
                throw new Error(
                  datos?.message ||
                  `No se pudo cancelar el pedido (HTTP ${respuesta.status}).`
                );
              }

              Alert.alert(
                'Pedido cancelado',
                'Tu pedido fue cancelado correctamente.'
              );

              await cargarPedidos();
            } catch (e: any) {
              Alert.alert(
                'No se pudo cancelar',
                e.message || 'Intenta nuevamente.'
              );

              await cargarPedidos();
            }
          },
        },
      ]
    );
  }

  async function completarPedido(pedidoId: number | string) {
    const key = String(pedidoId);

    if (completando !== null) return;

    setCompletando(key);

    try {
      const token = await AsyncStorage.getItem('tokenUsuario');

      if (!token) {
        throw new Error(
          'Tu sesión expiró. Inicia sesión nuevamente.'
        );
      }

      const respuesta = await fetch(
        `${await getApiUrl()}completar_pedido.php`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            'Cache-Control': 'no-cache',
          },
          body: JSON.stringify({ pedido_id: pedidoId }),
        }
      );

      const textoRespuesta = await respuesta.text();

      console.log(
        'completar_pedido.php - HTTP:',
        respuesta.status
      );

      console.log(
        'completar_pedido.php - respuesta:',
        textoRespuesta
      );

      let datos: any;

      try {
        datos = JSON.parse(
          textoRespuesta.replace(/^\uFEFF/, '').trim()
        );
      } catch {
        throw new Error(
          `El servidor no devolvió JSON válido. Respuesta: ${textoRespuesta.substring(0, 250)}`
        );
      }

      if (!respuesta.ok || datos?.success !== true) {
        throw new Error(
          datos?.message ||
          `No se pudo confirmar la recogida (HTTP ${respuesta.status}).`
        );
      }

      setPedidos((anteriores) => {
        const actualizados = anteriores.map((pedido) =>
          String(pedido.id) === key
            ? { ...pedido, estado: 'completado' }
            : pedido
        );
        pedidosRef.current = actualizados;
        return actualizados;
      });

      setError('');
    } catch (e: any) {
      console.error('Error al completar pedido:', e);

      Alert.alert(
        'No se pudo completar',
        e?.message || 'Ocurrió un error al confirmar la recogida.'
      );
    } finally {
      setCompletando(null);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={cerrar}
    >
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}
        edges={['top', 'bottom']}
      >
        {/* Encabezado */}
        <View
          style={{
            backgroundColor: colors.surface,
            paddingHorizontal: 20,
            paddingVertical: 17,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <View>
            <Text
              style={{
                fontSize: 25,
                fontWeight: '900',
                color: colors.text,
              }}
            >
              Mis pedidos
            </Text>

            <Text
              style={{
                color: colors.secondaryText,
                fontSize: 13,
                marginTop: 3,
              }}
            >
              Sigue tu pedido paso a paso
            </Text>
          </View>

          <TouchableOpacity
            onPress={cerrar}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: isDark ? '#493016' : '#fff0e2',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={24} color="#ff8500" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ backgroundColor: colors.background }}
          contentContainerStyle={{
            padding: 17,
            paddingBottom: 35,
            flexGrow: 1,
          }}
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              onRefresh={() => cargarPedidos(true)}
              tintColor="#ff8500"
            />
          }
        >
          {cargando && pedidos.length === 0 ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                padding: 50,
              }}
            >
              <ActivityIndicator size="large" color="#ff8500" />

              <Text
                style={{
                  color: colors.secondaryText,
                  marginTop: 13,
                }}
              >
                Consultando tus pedidos...
              </Text>
            </View>
          ) : error && pedidos.length === 0 ? (
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 22,
                padding: 25,
                alignItems: 'center',
                marginTop: 25,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Ionicons
                name="cloud-offline-outline"
                size={52}
                color="#d94848"
              />

              <Text
                style={{
                  color: colors.text,
                  fontWeight: '800',
                  fontSize: 18,
                  marginTop: 12,
                }}
              >
                No pudimos cargar tus pedidos
              </Text>

              <Text
                style={{
                  color: colors.secondaryText,
                  textAlign: 'center',
                  marginTop: 7,
                }}
              >
                {error}
              </Text>

              <TouchableOpacity
                onPress={() => cargarPedidos()}
                style={{
                  backgroundColor: '#ff8500',
                  padding: 13,
                  paddingHorizontal: 22,
                  borderRadius: 12,
                  marginTop: 18,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>
                  Intentar de nuevo
                </Text>
              </TouchableOpacity>
            </View>
          ) : pedidos.length === 0 ? (
            <View
              style={{
                flex: 1,
                minHeight: 400,
                justifyContent: 'center',
                alignItems: 'center',
                padding: 25,
              }}
            >
              <View
                style={{
                  width: 125,
                  height: 125,
                  borderRadius: 65,
                  backgroundColor: isDark ? '#493016' : '#fff0e2',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name="receipt-outline"
                  size={65}
                  color="#ff8500"
                />
              </View>

              <Text
                style={{
                  color: colors.text,
                  fontSize: 22,
                  fontWeight: '900',
                  marginTop: 22,
                }}
              >
                Aún no tienes pedidos
              </Text>

              <Text
                style={{
                  color: colors.secondaryText,
                  fontSize: 14,
                  textAlign: 'center',
                  lineHeight: 21,
                  marginTop: 9,
                }}
              >
                Cuando realices tu primer pedido, podrás seguir aquí su preparación y entrega.
              </Text>

              <TouchableOpacity
                onPress={cerrar}
                style={{
                  backgroundColor: '#ff8500',
                  paddingVertical: 14,
                  paddingHorizontal: 25,
                  borderRadius: 14,
                  marginTop: 23,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '900' }}>
                  Explorar productos
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            pedidos.map((pedido) => {
              const estado = obtenerEstado(pedido.estado || '', isDark);
              const segundos = segundosParaCancelar(pedido.fecha, ahora);

              return (
                <View
                  key={String(pedido.id)}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 21,
                    padding: 17,
                    marginBottom: 16,
                    elevation: 2,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  {/* Número y estado */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <View>
                      <Text
                        style={{
                          color: colors.secondaryText,
                          fontSize: 12,
                        }}
                      >
                        NÚMERO DE PEDIDO
                      </Text>

                      <Text
                        style={{
                          color: colors.text,
                          fontSize: 21,
                          fontWeight: '900',
                          marginTop: 3,
                        }}
                      >
                        #{pedido.id}
                      </Text>
                    </View>

                    <View
                      style={{
                        backgroundColor: estado.fondo,
                        borderRadius: 20,
                        paddingHorizontal: 11,
                        paddingVertical: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Ionicons
                        name={estado.icono}
                        size={16}
                        color={estado.color}
                      />

                      <Text
                        style={{
                          color: estado.color,
                          fontSize: 11,
                          fontWeight: '800',
                        }}
                      >
                        {pedido.estado}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={{
                      color: colors.secondaryText,
                      fontSize: 12,
                      marginTop: 8,
                    }}
                  >
                    {formatearFecha(pedido.fecha)}
                  </Text>

                  {/* Cancelación */}
                  {pedido.estado.toLowerCase() === 'pendiente' &&
                    segundos > 0 && (
                      <View
                        style={{
                          marginTop: 13,
                          padding: 13,
                          backgroundColor: isDark ? '#49351f' : '#fff7ed',
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: isDark ? '#75491f' : '#ffdfbd',
                        }}
                      >
                        <Text
                          style={{
                            color: isDark ? '#ffc078' : '#a65b16',
                            fontSize: 12,
                            marginBottom: 9,
                            textAlign: 'center',
                          }}
                        >
                          Puedes cancelar durante el primer minuto. Tiempo restante: {segundos} s
                        </Text>

                        <TouchableOpacity
                          onPress={() => cancelarPedido(pedido.id)}
                          style={{
                            backgroundColor: '#dc4545',
                            paddingVertical: 12,
                            borderRadius: 11,
                            alignItems: 'center',
                          }}
                        >
                          <Text
                            style={{
                              color: '#fff',
                              fontWeight: '900',
                              fontSize: 14,
                            }}
                          >
                            Cancelar pedido
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                  {/* Estado actual */}
                  <View
                    style={{
                      backgroundColor: estado.fondo,
                      borderRadius: 15,
                      padding: 14,
                      marginTop: 17,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 11,
                    }}
                  >
                    <Ionicons
                      name={estado.icono}
                      size={30}
                      color={estado.color}
                    />

                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: estado.color,
                          fontWeight: '900',
                          fontSize: 15,
                        }}
                      >
                        {estado.titulo}
                      </Text>

                      <Text
                        style={{
                          color: isDark ? '#d0d0d0' : '#666',
                          fontSize: 12,
                          lineHeight: 18,
                          marginTop: 3,
                        }}
                      >
                        {estado.descripcion}
                      </Text>

                      {pedido.estado.toLowerCase() === 'cancelado' &&
                        pedido.motivo_cancelacion ? (
                          <Text
                            style={{
                              color: isDark ? '#ff9999' : '#a33a32',
                              fontSize: 12,
                              lineHeight: 18,
                              marginTop: 6,
                            }}
                          >
                            Motivo: {pedido.motivo_cancelacion}
                          </Text>
                        ) : null}
                    </View>
                  </View>

                  {/* Seguimiento */}
                  {pedido.estado.toLowerCase() !== 'cancelado' && (
                    <View
                      style={{
                        marginTop: 21,
                        marginBottom: 7,
                      }}
                    >
                      {[
                        {
                          titulo: 'Pedido recibido',
                          detalle: 'La cafetería recibió tu pedido.',
                        },
                        {
                          titulo: 'Pedido aceptado y en preparación',
                          detalle: 'La cafetería está preparando tu pedido.',
                        },
                        {
                          titulo: 'Listo para recoger',
                          detalle: 'Tu pedido está preparado.',
                        },
                        {
                          titulo: 'Pedido completado',
                          detalle: 'Confirmaste que recogiste tu pedido.',
                        },
                      ].map((paso, indice) => {
                        const activo = estado.paso >= indice;
                        const ultimo = indice === 3;

                        return (
                          <View
                            key={paso.titulo}
                            style={{
                              flexDirection: 'row',
                              minHeight: ultimo ? 42 : 58,
                            }}
                          >
                            <View
                              style={{
                                width: 29,
                                alignItems: 'center',
                              }}
                            >
                              <View
                                style={{
                                  width: 25,
                                  height: 25,
                                  borderRadius: 13,
                                  backgroundColor: activo
                                    ? '#ff8500'
                                    : (isDark ? '#424242' : '#e6e6e6'),
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Ionicons
                                  name={
                                    activo
                                      ? 'checkmark'
                                      : 'ellipse-outline'
                                  }
                                  size={14}
                                  color={activo ? '#fff' : colors.secondaryText}
                                />
                              </View>

                              {!ultimo && (
                                <View
                                  style={{
                                    width: 2,
                                    flex: 1,
                                    backgroundColor:
                                      estado.paso > indice
                                        ? '#ff8500'
                                        : colors.border,
                                  }}
                                />
                              )}
                            </View>

                            <View
                              style={{
                                flex: 1,
                                paddingLeft: 10,
                                paddingBottom: 12,
                              }}
                            >
                              <Text
                                style={{
                                  color: activo
                                    ? colors.text
                                    : colors.secondaryText,
                                  fontWeight: '800',
                                  fontSize: 13,
                                }}
                              >
                                {paso.titulo}
                              </Text>

                              <Text
                                style={{
                                  color: colors.secondaryText,
                                  fontSize: 11,
                                  marginTop: 3,
                                }}
                              >
                                {paso.detalle}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {/* Confirmación de recogida */}
                  {pedido.estado.toLowerCase() === 'listo' && (
                    <>
                      <DeslizarParaCompletar
                        disabled={completando === String(pedido.id)}
                        onComplete={() => completarPedido(pedido.id)}
                      />

                      {completando === String(pedido.id) && (
                        <ActivityIndicator
                          color="#ff8500"
                          style={{ marginTop: 10 }}
                        />
                      )}
                    </>
                  )}

                  <View
                    style={{
                      height: 1,
                      backgroundColor: colors.border,
                      marginVertical: 13,
                    }}
                  />

                  {/* Resumen */}
                  <Text
                    style={{
                      color: colors.text,
                      fontWeight: '900',
                      fontSize: 15,
                      marginBottom: 10,
                    }}
                  >
                    Resumen del pedido
                  </Text>

                  {(pedido.productos || []).map((producto, indice) => (
                    <View
                      key={`${pedido.id}-${indice}`}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 9,
                      }}
                    >
                      <Text
                        style={{
                          color: colors.secondaryText,
                          flex: 1,
                          fontSize: 13,
                        }}
                      >
                        {producto.cantidad} × {producto.nombre}
                      </Text>

                      <Text
                        style={{
                          color: colors.text,
                          fontWeight: '700',
                          fontSize: 13,
                        }}
                      >
                        ${Number(producto.subtotal).toFixed(2)}
                      </Text>
                    </View>
                  ))}

                  <View
                    style={{
                      height: 1,
                      backgroundColor: colors.border,
                      marginVertical: 12,
                    }}
                  />

                  {/* Total y método de pago */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <View>
                      <Text
                        style={{
                          color: colors.secondaryText,
                          fontSize: 11,
                        }}
                      >
                        Método de pago
                      </Text>

                      <Text
                        style={{
                          color: colors.text,
                          fontWeight: '700',
                          marginTop: 3,
                        }}
                      >
                        {pedido.metodo_pago || 'No especificado'}
                      </Text>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={{
                          color: colors.secondaryText,
                          fontSize: 11,
                        }}
                      >
                        Total
                      </Text>

                      <Text
                        style={{
                          color: '#ff8500',
                          fontSize: 23,
                          fontWeight: '900',
                          marginTop: 2,
                        }}
                      >
                        ${Number(pedido.total).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
