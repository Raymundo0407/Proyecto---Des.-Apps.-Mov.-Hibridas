
import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  Text,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../styles/alumno.styles';
import { useTheme } from '../../context/ThemeContext';

type ProductoCarrito = {
  id: number | string;
  nombre: string;
  descripcion?: string;
  categoria?: string;
  precio: number;
  imagen?: string;
  cantidad: number;
};

type Props = {
  visible: boolean;
  esEscritorio: boolean;
  esTablet: boolean;
  carrito: ProductoCarrito[];
  cantidadTotal: number;
  total: number;
  metodoPago: '1' | '2';
  setMetodoPago: (valor: '1' | '2') => void;
  numeroTarjeta: string;
  setNumeroTarjeta: (valor: string) => void;
  nombreTarjeta: string;
  setNombreTarjeta: (valor: string) => void;
  fechaTarjeta: string;
  setFechaTarjeta: (valor: string) => void;
  cvv: string;
  setCvv: (valor: string) => void;
  obtenerUrlImagen: (imagen?: string) => string | undefined;
  cambiarCantidad: (id: number | string, cambio: number) => void;
  eliminarProducto: (id: number | string) => void;
  formatearFechaTarjeta: (valor: string) => string;
  crearPedido: () => void;
  procesandoPedido: boolean;
  repetirUltimaOrden: () => void;
  repitiendoPedido: boolean;
  cerrar: () => void;
};

export default function CartModal({
  visible,
  esEscritorio,
  esTablet,
  carrito,
  cantidadTotal,
  total,
  metodoPago,
  setMetodoPago,
  numeroTarjeta,
  setNumeroTarjeta,
  nombreTarjeta,
  setNombreTarjeta,
  fechaTarjeta,
  setFechaTarjeta,
  cvv,
  setCvv,
  obtenerUrlImagen,
  cambiarCantidad,
  eliminarProducto,
  formatearFechaTarjeta,
  crearPedido,
  procesandoPedido,
  repetirUltimaOrden,
  repitiendoPedido,
  cerrar,
}: Props) {
  const [selectorVisible, setSelectorVisible] = useState(false);
  const [selectorTipo, setSelectorTipo] = useState<'mes' | 'anio'>('mes');

  const { colors, isDark } = useTheme();

  const mesSeleccionado = fechaTarjeta.split('/')[0] || '';
  const anioSeleccionado = fechaTarjeta.split('/')[1] || '';

  const opcionesSelector = selectorTipo === 'mes'
    ? [
        { label: '01 - Enero', value: '01' },
        { label: '02 - Febrero', value: '02' },
        { label: '03 - Marzo', value: '03' },
        { label: '04 - Abril', value: '04' },
        { label: '05 - Mayo', value: '05' },
        { label: '06 - Junio', value: '06' },
        { label: '07 - Julio', value: '07' },
        { label: '08 - Agosto', value: '08' },
        { label: '09 - Septiembre', value: '09' },
        { label: '10 - Octubre', value: '10' },
        { label: '11 - Noviembre', value: '11' },
        { label: '12 - Diciembre', value: '12' },
      ]
    : Array.from({ length: 11 }, (_, i) => new Date().getFullYear() + i).map((anio) => ({
        label: String(anio),
        value: String(anio).slice(-2),
      }));

  function seleccionarFecha(valor: string) {
    const nuevaFecha = selectorTipo === 'mes'
      ? `${valor}/${anioSeleccionado}`
      : `${mesSeleccionado}/${valor}`;

    setFechaTarjeta(nuevaFecha);
    setSelectorVisible(false);
  }

  const estiloEtiqueta = {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700' as const,
  };

  const estiloInput = {
    backgroundColor: colors.input,
    color: colors.text,
    borderColor: colors.border,
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={cerrar}
    >
      <SafeAreaProvider>
        <View
          style={[
            styles.modalFondo,
            { backgroundColor: 'rgba(0,0,0,0.65)' },
          ]}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={cerrar}
          />

          <SafeAreaView
            edges={['top', 'bottom']}
            style={[
              styles.carritoPanel,
              esEscritorio && styles.carritoPanelEscritorio,
              esTablet && styles.carritoPanelTablet,
              { backgroundColor: colors.background },
            ]}
          >
            <KeyboardAvoidingView
              style={{ flex: 1, backgroundColor: colors.background }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <LinearGradient
                colors={['#ff9500', '#ff6a00']}
                style={styles.carritoHeader}
              >
                <View>
                  <Text style={styles.carritoTitulo}>Mi carrito</Text>
                  <Text style={styles.carritoSubtitulo}>
                    {cantidadTotal} producto(s)
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.cerrarModalBoton}
                  onPress={cerrar}
                >
                  <Ionicons name="close" size={27} color="#fff" />
                </TouchableOpacity>
              </LinearGradient>

              <ScrollView
                style={[
                  styles.carritoLista,
                  { backgroundColor: colors.background },
                ]}
                contentContainerStyle={{ paddingBottom: 15 }}
              >
                <TouchableOpacity
                  onPress={repetirUltimaOrden}
                  disabled={repitiendoPedido}
                  style={{
                    marginHorizontal: 16,
                    marginTop: 14,
                    marginBottom: 10,
                    paddingVertical: 13,
                    paddingHorizontal: 15,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#ff8500',
                    backgroundColor: isDark ? '#352619' : '#fff7ed',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 9,
                    opacity: repitiendoPedido ? 0.65 : 1,
                  }}
                >
                  {repitiendoPedido ? (
                    <ActivityIndicator size="small" color="#ff8500" />
                  ) : (
                    <Ionicons
                      name="refresh-circle-outline"
                      size={21}
                      color="#ff8500"
                    />
                  )}

                  <Text
                    style={{
                      color: isDark ? '#ffb45e' : '#d96d00',
                      fontWeight: '800',
                      fontSize: 14,
                    }}
                  >
                    {repitiendoPedido
                      ? 'Cargando última orden...'
                      : 'Repetir última orden'}
                  </Text>
                </TouchableOpacity>

                {carrito.length === 0 ? (
                  <View style={styles.carritoVacio}>
                    <Ionicons
                      name="cart-outline"
                      size={65}
                      color={colors.secondaryText}
                    />

                    <Text
                      style={[
                        styles.carritoVacioTitulo,
                        { color: colors.text },
                      ]}
                    >
                      Tu carrito está vacío
                    </Text>

                    <Text
                      style={[
                        styles.carritoVacioTexto,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Agrega algo delicioso para continuar.
                    </Text>
                  </View>
                ) : (
                  carrito.map((producto) => {
                    const imagen = obtenerUrlImagen(producto.imagen);

                    return (
                      <View
                        key={String(producto.id)}
                        style={[
                          styles.carritoItem,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        {imagen ? (
                          <Image
                            source={{ uri: imagen }}
                            style={styles.carritoImagen}
                          />
                        ) : (
                          <View
                            style={[
                              styles.carritoImagen,
                              styles.imagenVacia,
                              { backgroundColor: colors.input },
                            ]}
                          >
                            <Ionicons
                              name="fast-food-outline"
                              size={30}
                              color="#ff9500"
                            />
                          </View>
                        )}

                        <View style={styles.carritoInfo}>
                          <Text
                            style={[
                              styles.carritoNombre,
                              { color: colors.text },
                            ]}
                            numberOfLines={2}
                          >
                            {producto.nombre}
                          </Text>

                          <Text
                            style={[
                              styles.carritoPrecio,
                              { color: colors.text },
                            ]}
                          >
                            ${(producto.precio * producto.cantidad).toFixed(2)}
                          </Text>

                          <View style={styles.cantidadControles}>
                            <TouchableOpacity
                              style={styles.cantidadBoton}
                              onPress={() =>
                                cambiarCantidad(producto.id, -1)
                              }
                            >
                              <Ionicons
                                name="remove"
                                size={17}
                                color="#ff8500"
                              />
                            </TouchableOpacity>

                            <Text
                              style={[
                                styles.cantidadNumero,
                                { color: colors.text },
                              ]}
                            >
                              {producto.cantidad}
                            </Text>

                            <TouchableOpacity
                              style={styles.cantidadBoton}
                              onPress={() =>
                                cambiarCantidad(producto.id, 1)
                              }
                            >
                              <Ionicons
                                name="add"
                                size={17}
                                color="#ff8500"
                              />
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.eliminarBoton}
                              onPress={() =>
                                eliminarProducto(producto.id)
                              }
                            >
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color="#e34b4b"
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>

              <View
                style={[
                  styles.carritoFooter,
                  {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                  },
                ]}
              >
                <View style={styles.totalFila}>
                  <Text
                    style={[
                      styles.totalEtiqueta,
                      { color: colors.text },
                    ]}
                  >
                    Total
                  </Text>

                  <Text style={styles.totalPrecio}>
                    ${total.toFixed(2)}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.metodoTitulo,
                    { color: colors.text },
                  ]}
                >
                  Método de pago
                </Text>

                <View style={styles.metodosFila}>
                  <TouchableOpacity
                    style={[
                      styles.metodoOpcion,
                      {
                        backgroundColor: metodoPago === '1'
                          ? '#ff8500'
                          : (isDark ? '#493016' : '#fff0df'),
                        borderColor: '#ff8500',
                      },
                    ]}
                    onPress={() => setMetodoPago('1')}
                  >
                    <Ionicons
                      name="cash-outline"
                      size={21}
                      color={metodoPago === '1' ? '#ffffff' : '#ff8500'}
                    />

                    <Text
                      style={[
                        styles.metodoTexto,
                        {
                          color: metodoPago === '1'
                            ? '#ffffff'
                            : colors.text,
                        },
                      ]}
                    >
                      Efectivo
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.metodoOpcion,
                      {
                        backgroundColor: metodoPago === '2'
                          ? '#ff8500'
                          : (isDark ? '#493016' : '#fff0df'),
                        borderColor: '#ff8500',
                      },
                    ]}
                    onPress={() => setMetodoPago('2')}
                  >
                    <Ionicons
                      name="card-outline"
                      size={21}
                      color={metodoPago === '2' ? '#ffffff' : '#ff8500'}
                    />

                    <Text
                      style={[
                        styles.metodoTexto,
                        {
                          color: metodoPago === '2'
                            ? '#ffffff'
                            : colors.text,
                        },
                      ]}
                    >
                      Tarjeta
                    </Text>
                  </TouchableOpacity>
                </View>

                {metodoPago === '2' && (
                  <View style={styles.datosTarjeta}>
                    <Text style={estiloEtiqueta}>
                      Número de tarjeta
                    </Text>

                    <TextInput
                      key="numeroTarjeta"
                      style={[
                        styles.inputTarjeta,
                        estiloInput,
                      ]}
                      placeholder="Número de tarjeta (16 dígitos)"
                      placeholderTextColor={colors.secondaryText}
                      keyboardType="numeric"
                      value={numeroTarjeta}
                      onChangeText={(valor) =>
                        setNumeroTarjeta(
                          valor.replace(/\D/g, '').slice(0, 16)
                        )
                      }
                      maxLength={16}
                    />

                    <Text style={estiloEtiqueta}>
                      Nombre del titular
                    </Text>

                    <TextInput
                      key="nombreTarjeta"
                      style={[
                        styles.inputTarjeta,
                        estiloInput,
                      ]}
                      placeholder="Nombre del titular"
                      placeholderTextColor={colors.secondaryText}
                      value={nombreTarjeta}
                      onChangeText={setNombreTarjeta}
                    />

                    <View style={styles.tarjetaFila}>
                      <View style={{ flex: 1, gap: 5 }}>
                        <Text style={estiloEtiqueta}>Mes</Text>

                        <TouchableOpacity
                          style={[
                            styles.inputTarjeta,
                            {
                              height: 48,
                              justifyContent: 'center',
                              paddingVertical: 0,
                              ...estiloInput,
                            },
                          ]}
                          onPress={() => {
                            setSelectorTipo('mes');
                            setSelectorVisible(true);
                          }}
                        >
                          <Text
                            style={{
                              color: mesSeleccionado
                                ? colors.text
                                : colors.secondaryText,
                              fontSize: 13,
                            }}
                          >
                            {mesSeleccionado || 'Elegir mes'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ flex: 1, gap: 5 }}>
                        <Text style={estiloEtiqueta}>Año</Text>

                        <TouchableOpacity
                          style={[
                            styles.inputTarjeta,
                            {
                              height: 48,
                              justifyContent: 'center',
                              paddingVertical: 0,
                              ...estiloInput,
                            },
                          ]}
                          onPress={() => {
                            setSelectorTipo('anio');
                            setSelectorVisible(true);
                          }}
                        >
                          <Text
                            style={{
                              color: anioSeleccionado
                                ? colors.text
                                : colors.secondaryText,
                              fontSize: 13,
                            }}
                          >
                            {anioSeleccionado
                              ? `20${anioSeleccionado}`
                              : 'Elegir año'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ flex: 1, gap: 5 }}>
                        <Text style={estiloEtiqueta}>CVV</Text>

                        <TextInput
                          key="cvvTarjeta"
                          style={[
                            styles.inputTarjeta,
                            {
                              height: 48,
                              paddingVertical: 0,
                              ...estiloInput,
                            },
                          ]}
                          placeholder="CVV"
                          placeholderTextColor={colors.secondaryText}
                          keyboardType="numeric"
                          secureTextEntry
                          value={cvv}
                          onChangeText={(valor) =>
                            setCvv(valor.replace(/\D/g, '').slice(0, 3))
                          }
                          maxLength={3}
                        />
                      </View>
                    </View>
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.checkoutBoton,
                    (carrito.length === 0 || procesandoPedido) &&
                      styles.checkoutDeshabilitado,
                    procesandoPedido && { opacity: 0.85 },
                  ]}
                  onPress={crearPedido}
                  disabled={carrito.length === 0 || procesandoPedido}
                  activeOpacity={0.85}
                >
                  {procesandoPedido ? (
                    <>
                      <ActivityIndicator
                        size="small"
                        color="#fff"
                      />
                      <Text style={styles.checkoutTexto}>
                        Realizando pedido...
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.checkoutTexto}>
                        Realizar pedido
                      </Text>

                      <Ionicons
                        name="arrow-forward"
                        size={22}
                        color="#fff"
                      />
                    </>
                  )}
                </TouchableOpacity>
              </View>

              <Modal
                visible={selectorVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setSelectorVisible(false)}
              >
                <View
                  style={{
                    flex: 1,
                    backgroundColor: 'rgba(0,0,0,0.45)',
                    justifyContent: 'center',
                    padding: 28,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 18,
                      padding: 18,
                      maxHeight: '65%',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 19,
                        fontWeight: '800',
                        color: colors.text,
                        marginBottom: 14,
                      }}
                    >
                      Seleccionar {selectorTipo === 'mes' ? 'mes' : 'año'}
                    </Text>

                    <ScrollView>
                      {opcionesSelector.map((opcion) => {
                        const seleccionado =
                          (selectorTipo === 'mes'
                            ? mesSeleccionado
                            : anioSeleccionado) === opcion.value;

                        return (
                          <TouchableOpacity
                            key={opcion.value}
                            onPress={() => seleccionarFecha(opcion.value)}
                            style={{
                              paddingVertical: 13,
                              paddingHorizontal: 12,
                              borderRadius: 10,
                              backgroundColor: seleccionado
                                ? (isDark ? '#493016' : '#fff0df')
                                : colors.input,
                              borderWidth: seleccionado ? 1 : 0,
                              borderColor: '#ff8500',
                              marginBottom: 5,
                            }}
                          >
                            <Text
                              style={{
                                color: seleccionado
                                  ? '#ff8500'
                                  : colors.text,
                                fontSize: 16,
                                fontWeight: seleccionado ? '800' : '500',
                              }}
                            >
                              {opcion.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <TouchableOpacity
                      onPress={() => setSelectorVisible(false)}
                      style={{
                        marginTop: 10,
                        backgroundColor: '#ff8500',
                        padding: 13,
                        borderRadius: 11,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={{
                          color: '#ffffff',
                          fontWeight: '800',
                        }}
                      >
                        Cerrar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Modal>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}
