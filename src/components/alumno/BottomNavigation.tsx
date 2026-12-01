import React from 'react';
import { Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from '../../styles/alumno.styles';
import { useTheme } from '../../context/ThemeContext';

type Props = {
  abrirPedidos: () => void;
  abrirPerfil: () => void;
};

export default function BottomNavigation({
  abrirPedidos,
  abrirPerfil,
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.bottomNav, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <TouchableOpacity style={styles.bottomItem}>
        <Ionicons name="home" size={23} color="#ff8500" />
        <Text style={styles.bottomActivo}>Inicio</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.bottomItem} onPress={abrirPedidos}>
        <Ionicons name="receipt-outline" size={23} color={colors.secondaryText} />
        <Text style={[styles.bottomTexto, { color: colors.secondaryText }]}>Pedidos</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.bottomItem} onPress={abrirPerfil}>
        <Ionicons name="person-outline" size={23} color={colors.secondaryText} />
        <Text style={[styles.bottomTexto, { color: colors.secondaryText }]}>Perfil</Text>
      </TouchableOpacity>
    </View>
  );
}
