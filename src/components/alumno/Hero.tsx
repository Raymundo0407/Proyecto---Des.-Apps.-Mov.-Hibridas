import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { styles } from '../../styles/alumno.styles';

type Props = {
  esEscritorio: boolean;
};

export default function Hero({ esEscritorio }: Props) {
  return (
    <LinearGradient
      colors={['#ffcc00', '#ffb300']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.hero,
        esEscritorio ? styles.heroEscritorio : styles.heroMovil,
      ]}
    >
      <View style={styles.heroTextoContenedor}>
        <Text style={styles.heroTitulo}>¿Tienes hambre?</Text>
        <Text style={styles.heroSubtitulo}>
          Encuentra algo delicioso para disfrutar.
        </Text>
        <Text style={styles.heroDetalle}>
          Elige tus productos favoritos y realiza tu pedido.
        </Text>
      </View>

      <View style={styles.heroIcono}>
        <Text style={{ fontSize: esEscritorio ? 105 : 75 }}>🍔</Text>
      </View>
    </LinearGradient>
  );
}
