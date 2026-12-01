import React from 'react';
import {
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles } from '../../styles/alumno.styles';
import { useTheme } from '../../context/ThemeContext';

type Props = {
  visible: boolean;
  nombre: string;
  matricula: string;
  universidad: string;
  cerrar: () => void;
  cerrarSesion: () => void;
};

export default function ProfileModal({
  visible,
  nombre,
  matricula,
  universidad,
  cerrar,
  cerrarSesion,
}: Props) {
  const { preference, setPreference, isDark, colors } = useTheme();

  const opciones = [
    { valor: 'light' as const, titulo: 'Claro', icono: 'sunny-outline' as const },
    { valor: 'dark' as const, titulo: 'Oscuro', icono: 'moon-outline' as const },
    { valor: 'auto' as const, titulo: 'Automático', icono: 'phone-portrait-outline' as const },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cerrar}
    >
      <View style={[styles.perfilFondo, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
        <View style={[
          styles.perfilTarjeta,
          { backgroundColor: colors.surface }
        ]}>
          <TouchableOpacity
            style={styles.perfilCerrar}
            onPress={cerrar}
          >
            <Ionicons name="close" size={25} color={colors.secondaryText} />
          </TouchableOpacity>

          <View style={styles.perfilAvatar}>
            <Ionicons name="person" size={48} color="#fff" />
          </View>

          <Text style={[styles.perfilTitulo, { color: colors.text }]}>
            Mi perfil
          </Text>
          <Text style={[styles.perfilNombre, { color: colors.text }]}>
            {nombre || 'Usuario'}
          </Text>

          <View style={[styles.perfilDato, { backgroundColor: colors.input }]}>
            <Ionicons name="id-card-outline" size={20} color="#ff8500" />
            <View>
              <Text style={[styles.perfilEtiqueta, { color: colors.secondaryText }]}>
                Matrícula
              </Text>
              <Text style={[styles.perfilValor, { color: colors.text }]}>
                {matricula || 'No disponible'}
              </Text>
            </View>
          </View>

          <View style={[styles.perfilDato, { backgroundColor: colors.input }]}>
            <Ionicons name="school-outline" size={20} color="#ff8500" />
            <View>
              <Text style={[styles.perfilEtiqueta, { color: colors.secondaryText }]}>
                Universidad
              </Text>
              <Text style={[styles.perfilValor, { color: colors.text }]}>
                {universidad || 'No disponible'}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 17, width: '100%' }}>
            <Text style={{
              color: colors.text,
              fontSize: 15,
              fontWeight: '800',
              marginBottom: 10,
            }}>
              Apariencia
            </Text>

            <View style={{ flexDirection: 'row', gap: 7 }}>
              {opciones.map((opcion) => {
                const seleccionado = preference === opcion.valor;

                return (
                  <TouchableOpacity
                    key={opcion.valor}
                    onPress={() => setPreference(opcion.valor)}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      paddingHorizontal: 4,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1.5,
                      borderColor: seleccionado ? '#ff8500' : colors.border,
                      backgroundColor: seleccionado
                        ? (isDark ? '#492b12' : '#fff0df')
                        : colors.input,
                    }}
                  >
                    <Ionicons
                      name={opcion.icono}
                      size={20}
                      color={seleccionado ? '#ff8500' : colors.secondaryText}
                    />
                    <Text style={{
                      color: seleccionado ? '#ff8500' : colors.text,
                      fontSize: 11,
                      fontWeight: '800',
                      marginTop: 5,
                    }}>
                      {opcion.titulo}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={styles.perfilSalir}
            onPress={() => {
              cerrar();
              cerrarSesion();
            }}
          >
            <Ionicons name="log-out-outline" size={20} color="#fff" />
            <Text style={styles.perfilSalirTexto}>
              Cerrar sesión
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
