import AVFoundation
import ExpoModulesCore

// Por dónde sale el sonido ahora (parlante del iPhone, Bluetooth del auto, CarPlay...).
public final class RamonAudioModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RamonAudio")

    Function("outputs") { () -> [[String: String]] in
      return AVAudioSession.sharedInstance().currentRoute.outputs.map { port in
        ["type": port.portType.rawValue, "name": port.portName]
      }
    }
  }
}
