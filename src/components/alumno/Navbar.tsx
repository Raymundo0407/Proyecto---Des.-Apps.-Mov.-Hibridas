import React from 'react';
import { Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from '../../styles/alumno.styles';
import { useTheme } from '../../context/ThemeContext';

type Props = {
  esEscritorio: boolean;
  universidad: string;
  cantidadTotal: number;
  abrirCarrito: () => void;
  abrirPedidos: () => void;
  abrirPerfil: () => void;
  cerrarSesion: () => void;
};

export default function Navbar({
  esEscritorio,
  cantidadTotal,
  abrirCarrito,
  abrirPedidos,
  abrirPerfil,
  cerrarSesion,
}: Props) {
  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.navbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.logoContenedor}>
        <Text style={styles.logo}>{'\u{1F354} Hambrea2'}</Text>
      </View>

      <View style={styles.navAcciones}>
        <TouchableOpacity
          style={[styles.navBotonCarrito, { backgroundColor: isDark ? '#352619' : '#fff2e6' }]}
          onPress={abrirCarrito}
        >
          <Ionicons name="cart-outline" size={22} color="#ff7b00" />
          <Text style={styles.navBotonTextoNaranja}>Carrito</Text>
          {cantidadTotal > 0 && (
            <View style={styles.contadorCarrito}>
              <Text style={styles.contadorTexto}>{cantidadTotal}</Text>
            </View>
          )}
        </TouchableOpacity>

        {esEscritorio && (
          <>
            <TouchableOpacity style={styles.navBotonPedidos} onPress={abrirPedidos}>
              <Ionicons name="receipt-outline" size={19} color="#2874c8" />
              <Text style={styles.navBotonTextoAzul}>Pedidos</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.navBotonPerfil} onPress={abrirPerfil}>
              <Ionicons name="person-outline" size={19} color="#8755c7" />
              <Text style={styles.navBotonTextoMorado}>Perfil</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.navBotonSalir} onPress={cerrarSesion}>
              <Ionicons name="log-out-outline" size={19} color="#e34b4b" />
              <Text style={styles.navBotonTextoRojo}>Salir</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}
