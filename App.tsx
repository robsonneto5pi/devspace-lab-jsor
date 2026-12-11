import { useJSOrStore } from './store/useJSOrStore'
import LandingScreen from './components/LandingScreen'
import Workspace from './components/Workspace'

export default function App() {
  const view = useJSOrStore((s) => s.view)
  return view === 'landing' ? <LandingScreen /> : <Workspace />
}
