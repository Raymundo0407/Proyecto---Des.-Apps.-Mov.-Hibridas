import React from 'react';
import {
  Image,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from '../../styles/alumno.styles';
import { useTheme } from '../../context/ThemeContext';

type Producto = {
  id: number | string;
  nombre: string;
  descripcion?: string;
  categoria?: string;
  precio: number;
  imagen?: string;
};

type Props = {
  producto: Producto;
  imagenUrl?: string;
  onAgregar: (producto: Producto) => void;
  tiendaAbierta: boolean;
};

export default function ProductCard({
  producto,
  imagenUrl,
  onAgregar,
  tiendaAbierta,
}: Props) {
  const { colors, isDark } = useTheme();

  return (
    <View style={[
      styles.productoCard,
      {
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: isDark ? 1 : 0,
      },
    ]}>
      {imagenUrl ? (
        <Image
          source={{ uri: imagenUrl }}
          style={styles.productoImagen}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.productoImagen, styles.imagenVacia, { backgroundColor: colors.input }]}>
          <Ionicons name="fast-food-outline" size={55} color="#ff9500" />
        </View>
      )}

      <View style={styles.productoContenido}>
        {!!producto.categoria && (
          <Text style={[styles.categoria, { color: '#ff8500' }]}>
            {producto.categoria}
          </Text>
        )}

        <Text style={[styles.productoNombre, { color: colors.text }]}>
          {producto.nombre}
        </Text>

        {!!producto.descripcion && (
          <Text style={[styles.productoDescripcion, { color: colors.secondaryText }]}>
            {producto.descripcion}
          </Text>
        )}

        <View style={styles.productoPie}>
          <Text style={styles.productoPrecio}>
            ${producto.precio.toFixed(2)}
          </Text>

          <TouchableOpacity
            onPress={() => onAgregar(producto)}
            disabled={!tiendaAbierta}
            style={[styles.agregarBoton, !tiendaAbierta && { opacity: 0.45 }]}
          >
            <Ionicons name="add" size={21} color="#fff" />
            <Text style={styles.agregarTexto}>
              {tiendaAbierta ? 'Agregar' : 'Cerrado'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
