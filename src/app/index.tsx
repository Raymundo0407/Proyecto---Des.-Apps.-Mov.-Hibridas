
import React, { useState } from 'react';
import {
  View, Text, TextInput, Image, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import {
  iniciarSesionAPI,
  registrarCuentaAPI
} from '../services/api';
import { styles } from '../styles/login.styles';

type Rol = 'cafeteria' | 'alumno';

type CampoProps = {
  icono: keyof typeof Ionicons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'email-address';
  secureTextEntry?: boolean;
  returnKeyType?: 'next' | 'done';
  editable?: boolean;
};

function Campo({
  icono,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  secureTextEntry = false,
  returnKeyType = 'next',
  editable = true,
}: CampoProps) {
  return (
    <View style={styles.inputShell}>
      <Ionicons name={icono} size={19} color="#A18D75" />

      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#A18D75"
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        editable={editable}
        returnKeyType={returnKeyType}
      />
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const amplia = width >= 760;

  const [currentRole, setCurrentRole] = useState<Rol>('alumno');
  const [modoRegistro, setModoRegistro] = useState(false);
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [universidad, setUniversidad] = useState('Instituto Tecnológico de Cancún');
  const [numeroActivacion, setNumeroActivacion] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);

  // ==========================================
  // NOTIFICACIONES ANDROID Y WEB
  // ==========================================

  const mostrarNotificacion = (
    titulo: string,
    mensaje: string
  ) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}\n\n${mensaje}`);
    } else {
      Alert.alert(titulo, mensaje);
    }
  };

  // ==========================================
  // LIMPIAR FORMULARIO
  // ==========================================

  const limpiarFormulario = () => {
    setUsuario('');
    setPassword('');
    setNombre('');
    setNumeroActivacion('');
    setConfirmarPassword('');
  };

  // ==========================================
  // SELECCIONAR ROL
  // ==========================================

  const seleccionarRol = (rol: Rol) => {
    if (cargando) return;

    setCurrentRole(rol);
    setModoRegistro(false);
    limpiarFormulario();
  };

  // ==========================================
  // INICIAR SESIÓN
  // ==========================================

  const iniciarSesion = async () => {
    const usuarioLimpio = usuario.trim();

    if (!usuarioLimpio || !password) {
      mostrarNotificacion(
        'Datos incompletos',
        'Escribe tu usuario y contraseña para continuar.'
      );
      return;
    }

    if (currentRole === 'alumno' && !/^\d+$/.test(usuarioLimpio)) {
      mostrarNotificacion(
        'Número de control incorrecto',
        'Debes ingresar tu número de control, no tu nombre.'
      );
      return;
    }

    if (
      currentRole === 'cafeteria' &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuarioLimpio)
    ) {
      mostrarNotificacion(
        'Correo incorrecto',
        'Ingresa un correo electrónico válido.'
      );
      return;
    }

    if (cargando) return;

    try {
      setCargando(true);

      const usuarioEnviar =
        currentRole === 'cafeteria'
          ? usuarioLimpio.toLowerCase()
          : usuarioLimpio;

      const resultado = await iniciarSesionAPI(
        usuarioEnviar,
        password,
        currentRole
      );

      if (!resultado || resultado.success !== true) {
        mostrarNotificacion(
          'No se pudo iniciar sesión',
          resultado?.message || 'Revisa tus datos e inténtalo nuevamente.'
        );
        return;
      }

      if (
        typeof resultado.token !== 'string' ||
        !resultado.token.trim()
      ) {
        mostrarNotificacion(
          'No se pudo validar tu acceso',
          'Inténtalo nuevamente. Si el problema continúa, contacta al administrador.'
        );
        return;
      }

      const rolUsuario = String(
        resultado.rol || currentRole
      ).trim().toLowerCase();

      if (rolUsuario !== currentRole) {
        mostrarNotificacion(
          'Acceso incorrecto',
          'El tipo de cuenta no coincide con la opción seleccionada.'
        );
        return;
      }

      const nombreUsuario =
        resultado.nombre || resultado.usuario || usuarioEnviar;

      const datosGuardar: [string, string][] = [
        ['tokenUsuario', String(resultado.token)],
        ['nombreUsuario', String(nombreUsuario)],
        ['matriculaUsuario', String(resultado.matricula || usuarioEnviar)],
        [
          'universidadUsuario',
          String(resultado.universidad || 'Tecnológico de Cancún')
        ],
        ['rolUsuario', rolUsuario]
      ];

      if (resultado.id !== undefined && resultado.id !== null) {
        datosGuardar.push(['usuario_id', String(resultado.id)]);
      }

      await AsyncStorage.multiSet(datosGuardar);

      if (rolUsuario === 'alumno') {
        router.replace('/alumno');
      } else if (rolUsuario === 'cafeteria') {
        router.replace('/cafeteria');
      }

    } catch (error) {
      console.error('ERROR COMPLETO DE LOGIN:', error);

      const mensaje =
        error instanceof Error
          ? error.message
          : String(error);

      mostrarNotificacion(
        'Error al iniciar sesión',
        mensaje || 'Ocurrió un error desconocido.'
      );

    } finally {
      setCargando(false);
    }
  };

  // ==========================================
  // REGISTRAR CUENTA
  // ==========================================

  const registrarCuenta = async () => {
    const nombreLimpio = nombre.trim();
    const datoLimpio = usuario.trim();
    const universidadLimpia = universidad.trim();

    // VALIDAR CAMPOS

    if (
      !nombreLimpio ||
      !datoLimpio ||
      !universidadLimpia ||
      !password ||
      !confirmarPassword
    ) {
      mostrarNotificacion(
        'Datos incompletos',
        'Completa todos los campos para crear tu cuenta.'
      );
      return;
    }

    // VALIDAR NÚMERO DE CONTROL

    if (currentRole === 'alumno' && !/^\d+$/.test(datoLimpio)) {
      mostrarNotificacion(
        'Número de control incorrecto',
        'El número de control debe contener solamente números.'
      );
      return;
    }

    // VALIDAR NÚMERO DE ACTIVACIÓN

    if (currentRole === 'cafeteria' && !numeroActivacion.trim()) {
      mostrarNotificacion(
        'Falta el código',
        'Ingresa el número de activación proporcionado para tu cafetería.'
      );
      return;
    }

    // VALIDAR CORREO

    if (
      currentRole === 'cafeteria' &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datoLimpio)
    ) {
      mostrarNotificacion(
        'Correo no válido',
        'Escribe un correo electrónico válido.'
      );
      return;
    }

    // VALIDAR CONTRASEÑA

    if (password.length < 6) {
      mostrarNotificacion(
        'Contraseña insegura',
        'La contraseña debe tener al menos 6 caracteres.'
      );
      return;
    }

    // CONFIRMAR CONTRASEÑA

    if (password !== confirmarPassword) {
      mostrarNotificacion(
        'Las contraseñas no coinciden',
        'Verifica que ambas contraseñas sean iguales.'
      );
      return;
    }

    if (cargando) return;

    try {
      setCargando(true);

      // ENVIAR REGISTRO AL SERVIDOR

      const resultado = await registrarCuentaAPI({
        rol: currentRole,
        nombre: nombreLimpio,
        dato:
          currentRole === 'cafeteria'
            ? datoLimpio.toLowerCase()
            : datoLimpio,
        universidad: universidadLimpia,
        numeroActivacion:
          currentRole === 'cafeteria'
            ? numeroActivacion.trim()
            : '',
        password,
      });

      // COMPROBAR RESPUESTA DEL SERVIDOR

      if (!resultado || resultado.success !== true) {
        throw new Error(
          resultado?.message || 'El servidor no confirmó el registro.'
        );
      }

      const mensajeExito =
        resultado.message ||
        'Tu cuenta se registró correctamente. Ahora puedes iniciar sesión.';

      // NOTIFICACIÓN DE ÉXITO

      if (Platform.OS === 'web') {

        window.alert(
          `¡Cuenta creada!\n\n${mensajeExito}`
        );

        setModoRegistro(false);
        setUsuario(datoLimpio);
        setPassword('');
        setConfirmarPassword('');
        setNombre('');
        setNumeroActivacion('');

      } else {

        Alert.alert(
          '¡Cuenta creada!',
          mensajeExito,
          [
            {
              text: 'Ir a iniciar sesión',
              onPress: () => {
                setModoRegistro(false);
                setUsuario(datoLimpio);
                setPassword('');
                setConfirmarPassword('');
                setNombre('');
                setNumeroActivacion('');
              },
            },
          ]
        );
      }

    } catch (error) {
      console.error('Error al registrar cuenta:', error);

      mostrarNotificacion(
        'No se pudo registrar',
        error instanceof Error
          ? error.message
          : 'No fue posible enviar tu registro al servidor. Inténtalo nuevamente.'
      );

    } finally {
      setCargando(false);
    }
  };

  // ==========================================
  // CAMBIAR MODO
  // ==========================================

  const cambiarModo = (registro: boolean) => {
    if (cargando) return;

    setModoRegistro(registro);
    limpiarFormulario();
    setMostrarPassword(false);
  };

  // ==========================================
  // INTERFAZ
  // ==========================================

  return (
    <LinearGradient
      colors={['#FFF4D8', '#FFE1A3', '#FFC85A']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.background}
    >
      <StatusBar style="dark" />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scroll,
              amplia && styles.scrollWide
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            <View style={[styles.card, amplia && styles.cardWide]}>

              {/* LADO VISUAL */}

              <View style={[styles.visualSide, amplia && styles.visualSideWide]}>
                <View style={styles.logoFrame}>
                  <Image
                    source={require('../../assets/images/logo.png')}
                    style={styles.logo}
                    resizeMode="contain"
                  />
                </View>

                <Text style={styles.brandName}>Hambrea2</Text>
                <Text style={styles.brandCaption}>PICK UP · ENCARGOS</Text>

                <Text style={styles.visualMessage}>
                  Todo lo que necesitas, en un solo lugar.
                </Text>
              </View>

              {/* FORMULARIO */}

              <View style={[styles.formSide, amplia && styles.formSideWide]}>
                <View style={styles.heading}>
                  <Text style={styles.eyebrow}>
                    {modoRegistro ? 'ÚNETE A HAMBREA2' : 'BIENVENIDO'}
                  </Text>

                  <Text style={styles.title}>
                    {modoRegistro ? 'Crear cuenta' : 'Inicia sesión'}
                  </Text>

                  <Text style={styles.subtitle}>
                    {modoRegistro
                      ? `Regístrate como ${currentRole === 'alumno' ? 'alumno' : 'cafetería'}.`
                      : 'Elige cómo deseas ingresar a Hambrea2.'}
                  </Text>
                </View>

                {/* SELECTOR DE ROL */}

                <View style={styles.roleSelector}>
                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      currentRole === 'alumno' && styles.roleSelected
                    ]}
                    onPress={() => seleccionarRol('alumno')}
                    disabled={cargando}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="school-outline"
                      size={21}
                      color={currentRole === 'alumno' ? '#FFFFFF' : '#8C765C'}
                    />

                    <Text
                      style={[
                        styles.roleLabel,
                        currentRole === 'alumno' && styles.roleLabelSelected
                      ]}
                    >
                      Alumno
                    </Text>

                    {currentRole === 'alumno' && (
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color="#FFFFFF"
                      />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      currentRole === 'cafeteria' && styles.roleSelected
                    ]}
                    onPress={() => seleccionarRol('cafeteria')}
                    disabled={cargando}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="storefront-outline"
                      size={21}
                      color={currentRole === 'cafeteria' ? '#FFFFFF' : '#8C765C'}
                    />

                    <Text
                      style={[
                        styles.roleLabel,
                        currentRole === 'cafeteria' && styles.roleLabelSelected
                      ]}
                    >
                      Cafetería
                    </Text>

                    {currentRole === 'cafeteria' && (
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color="#FFFFFF"
                      />
                    )}
                  </TouchableOpacity>
                </View>

                {/* MODO REGISTRO */}

                {modoRegistro ? (
                  <>
                    <View style={styles.formIntro}>
                      <Text style={styles.formTitle}>
                        Registro de {currentRole === 'alumno' ? 'alumno' : 'cafetería'}
                      </Text>

                      <Text style={styles.formHint}>
                        {currentRole === 'alumno'
                          ? 'Completa tus datos escolares.'
                          : 'Registra los datos de tu cafetería.'}
                      </Text>
                    </View>

                    <View style={styles.fields}>
                      <Campo
                        icono="person-outline"
                        placeholder="Nombre completo"
                        value={nombre}
                        onChangeText={setNombre}
                        editable={!cargando}
                      />

                      <Campo
                        icono={currentRole === 'alumno' ? 'school-outline' : 'mail-outline'}
                        placeholder={
                          currentRole === 'alumno'
                            ? 'Número de control'
                            : 'Correo electrónico'
                        }
                        value={usuario}
                        onChangeText={setUsuario}
                        keyboardType={
                          currentRole === 'cafeteria'
                            ? 'email-address'
                            : 'default'
                        }
                        editable={!cargando}
                      />

                      <Campo
                        icono="business-outline"
                        placeholder="Universidad"
                        value={universidad}
                        onChangeText={setUniversidad}
                        editable={!cargando}
                      />

                      {currentRole === 'cafeteria' && (
                        <Campo
                          icono="key-outline"
                          placeholder="Número de activación"
                          value={numeroActivacion}
                          onChangeText={setNumeroActivacion}
                          editable={!cargando}
                        />
                      )}

                      <View style={styles.inputShell}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={19}
                          color="#A18D75"
                        />

                        <TextInput
                          style={styles.input}
                          placeholder="Crear contraseña"
                          placeholderTextColor="#A18D75"
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!mostrarPassword}
                          autoCapitalize="none"
                          editable={!cargando}
                          returnKeyType="next"
                        />

                        <TouchableOpacity
                          onPress={() => setMostrarPassword(!mostrarPassword)}
                          disabled={cargando}
                        >
                          <Ionicons
                            name={mostrarPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color="#8C8172"
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.inputShell}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={19}
                          color="#A18D75"
                        />

                        <TextInput
                          style={styles.input}
                          placeholder="Confirmar contraseña"
                          placeholderTextColor="#A18D75"
                          value={confirmarPassword}
                          onChangeText={setConfirmarPassword}
                          secureTextEntry={!mostrarPassword}
                          autoCapitalize="none"
                          editable={!cargando}
                          returnKeyType="done"
                          onSubmitEditing={registrarCuenta}
                        />
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.submitButton,
                          cargando && styles.submitDisabled
                        ]}
                        onPress={registrarCuenta}
                        disabled={cargando}
                        activeOpacity={0.88}
                      >
                        {cargando ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Text style={styles.submitText}>Crear cuenta</Text>

                            <Ionicons
                              name="person-add-outline"
                              size={19}
                              color="#FFFFFF"
                            />
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    {/* MODO INICIO DE SESIÓN */}

                    <View style={styles.formIntro}>
                      <Text style={styles.formTitle}>
                        {currentRole === 'alumno'
                          ? 'Acceso para alumnos'
                          : 'Acceso para cafetería'}
                      </Text>

                      <Text style={styles.formHint}>
                        {currentRole === 'alumno'
                          ? 'Usa tu número de control y contraseña.'
                          : 'Ingresa con tu correo electrónico y contraseña.'}
                      </Text>
                    </View>

                    <View style={styles.fields}>
                      <Campo
                        icono={currentRole === 'alumno' ? 'person-outline' : 'mail-outline'}
                        placeholder={
                          currentRole === 'alumno'
                            ? 'Número de control'
                            : 'Correo electrónico'
                        }
                        value={usuario}
                        onChangeText={setUsuario}
                        keyboardType={
                          currentRole === 'cafeteria'
                            ? 'email-address'
                            : 'default'
                        }
                        editable={!cargando}
                      />

                      <View style={styles.inputShell}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={19}
                          color="#A18D75"
                        />

                        <TextInput
                          style={styles.input}
                          placeholder="Contraseña"
                          placeholderTextColor="#A18D75"
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!mostrarPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          editable={!cargando}
                          returnKeyType="done"
                          onSubmitEditing={iniciarSesion}
                        />

                        <TouchableOpacity
                          onPress={() => setMostrarPassword(!mostrarPassword)}
                          disabled={cargando}
                          accessibilityRole="button"
                          accessibilityLabel={
                            mostrarPassword
                              ? 'Ocultar contraseña'
                              : 'Mostrar contraseña'
                          }
                        >
                          <Ionicons
                            name={mostrarPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={21}
                            color="#8C8172"
                          />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.submitButton,
                          cargando && styles.submitDisabled
                        ]}
                        onPress={iniciarSesion}
                        disabled={cargando}
                        activeOpacity={0.88}
                      >
                        {cargando ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Text style={styles.submitText}>Entrar</Text>

                            <Ionicons
                              name="arrow-forward"
                              size={20}
                              color="#FFFFFF"
                            />
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {/* ENLACE DE REGISTRO */}

                <View style={styles.registerRow}>
                  <Text style={styles.registerText}>
                    {modoRegistro
                      ? '¿Ya tienes cuenta?'
                      : '¿Aún no tienes cuenta?'}
                  </Text>

                  <TouchableOpacity
                    onPress={() => cambiarModo(!modoRegistro)}
                    disabled={cargando}
                  >
                    <Text style={styles.registerLink}>
                      {modoRegistro ? 'Iniciar sesión' : 'Crear cuenta'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.footerText}>
                  Hambrea2 · Tu cafetería más cerca
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
