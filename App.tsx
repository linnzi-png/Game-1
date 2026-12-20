import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RunScreen } from './src/screens/RunScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <RunScreen />
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
