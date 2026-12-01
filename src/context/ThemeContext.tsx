import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LightSensor } from 'expo-sensors';

type ThemePreference = 'light' | 'dark' | 'auto';

type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  secondaryText: string;
  border: string;
  primary: string;
  input: string;
};

type ThemeContextType = {
  preference: ThemePreference;
  isDark: boolean;
  setPreference: (value: ThemePreference) => void;
  colors: ThemeColors;
};

const STORAGE_KEY = 'hambrea2_theme_preference';
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const LIGHT_COLORS: ThemeColors = {
  background: '#f5f5f5',
  surface: '#ffffff',
  text: '#222222',
  secondaryText: '#666666',
  border: '#eeeeee',
  primary: '#ff8500',
  input: '#ffffff',
};

const DARK_COLORS: ThemeColors = {
  background: '#121212',
  surface: '#1e1e1e',
  text: '#ffffff',
  secondaryText: '#bdbdbd',
  border: '#383838',
  primary: '#ff8500',
  input: '#292929',
};

const ANIMATED_COLOR_KEYS: (keyof ThemeColors)[] = [
  'background',
  'surface',
  'text',
  'secondaryText',
  'border',
  'input',
];

function mezclarColor(inicio: string, fin: string, progreso: number): string {
  const a = inicio.replace('#', '');
  const b = fin.replace('#', '');

  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);

  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);

  const r = Math.round(ar + (br - ar) * progreso);
  const g = Math.round(ag + (bg - ag) * progreso);
  const blue = Math.round(ab + (bb - ab) * progreso);

  return `#${[r, g, blue]
    .map((valor) => valor.toString(16).padStart(2, '0'))
    .join('')}`;
}

function obtenerColores(isDark: boolean): ThemeColors {
  return isDark ? DARK_COLORS : LIGHT_COLORS;
}

function interpolarColores(
  inicio: ThemeColors,
  fin: ThemeColors,
  progreso: number,
): ThemeColors {
  const resultado: ThemeColors = {
    ...fin,
    primary: fin.primary,
  };

  ANIMATED_COLOR_KEYS.forEach((key) => {
    resultado[key] = mezclarColor(inicio[key], fin[key], progreso);
  });

  return resultado;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const sistema = useColorScheme();

  const [preference, setPreferenceState] = useState<ThemePreference>('auto');
  const [isDark, setIsDark] = useState(sistema === 'dark');
  const [cargado, setCargado] = useState(false);

  const [colors, setColors] = useState<ThemeColors>(() =>
    obtenerColores(sistema === 'dark'),
  );
  const colorsRef = useRef<ThemeColors>(obtenerColores(sistema === 'dark'));

  useEffect(() => {
    let activo = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!activo) return;
        if (value === 'light' || value === 'dark' || value === 'auto') {
          setPreferenceState(value);
        }
      })
      .catch(console.warn)
      .finally(() => {
        if (activo) setCargado(true);
      });

    return () => {
      activo = false;
    };
  }, []);

  const setPreference = (value: ThemePreference) => {
    setPreferenceState(value);
    AsyncStorage.setItem(STORAGE_KEY, value).catch(console.warn);
  };

  useEffect(() => {
    if (!cargado) return;

    if (preference === 'light') {
      setIsDark(false);
      return;
    }

    if (preference === 'dark') {
      setIsDark(true);
      return;
    }

    let suscripcion: { remove: () => void } | undefined;
    let cancelado = false;

    const usarTemaSistema = () => {
      if (!cancelado) setIsDark(sistema === 'dark');
    };

    LightSensor.isAvailableAsync()
      .then((disponible) => {
        if (cancelado) return;

        if (!disponible) {
          usarTemaSistema();
          return;
        }

        LightSensor.setUpdateInterval(1000);
        suscripcion = LightSensor.addListener(({ illuminance }) => {
          if (cancelado || !Number.isFinite(illuminance)) return;

          setIsDark((actual) => {
            if (illuminance < 30) return true;
            if (illuminance > 60) return false;
            return actual;
          });
        });
      })
      .catch(usarTemaSistema);

    return () => {
      cancelado = true;
      suscripcion?.remove();
    };
  }, [preference, cargado, sistema]);

  // Interpolación de colores con requestAnimationFrame: no crea ni modifica
  // objetos Animated, evitando el conflicto con React Compiler.
  useEffect(() => {
    const inicio = colorsRef.current;
    const destino = obtenerColores(isDark);
    const duracion = 750;
    const tiempoInicio = Date.now();
    let frameId = 0;
    let cancelado = false;

    const avanzar = () => {
      if (cancelado) return;

      const transcurrido = Date.now() - tiempoInicio;
      const lineal = Math.min(transcurrido / duracion, 1);

      // Curva ease-in-out cúbica para un cambio natural, sin saltos.
      const progreso = lineal < 0.5
        ? 4 * lineal * lineal * lineal
        : 1 - Math.pow(-2 * lineal + 2, 3) / 2;

      const siguientes = interpolarColores(inicio, destino, progreso);
      colorsRef.current = siguientes;
      setColors(siguientes);

      if (lineal < 1) {
        frameId = requestAnimationFrame(avanzar);
      }
    };

    frameId = requestAnimationFrame(avanzar);

    return () => {
      cancelado = true;
      cancelAnimationFrame(frameId);
    };
  }, [isDark]);

  const value = useMemo(() => ({
    preference,
    isDark,
    setPreference,
    colors,
  }), [preference, isDark, colors]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme debe utilizarse dentro de ThemeProvider');
  }

  return context;
}
