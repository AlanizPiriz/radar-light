import AVFoundation
import ExpoModulesCore

// Módulo de audio de Ramón.
// - outputs(): por dónde sale el sonido ahora (parlante del iPhone, Bluetooth del auto, CarPlay...).
// - otherAudioPlaying(): si otra app está sonando en el celular (música, podcast).
// - play(uri, duck): reproduce un pitido o una frase como AVISO DE NAVEGACIÓN (modo voicePrompt, como Waze):
//   activa el audio solo mientras suena y después lo suelta avisando a los demás (notifyOthersOnDeactivation),
//   así la música vuelve a su volumen y CarPlay puede volver a la radio. Si llegan varios, los encola.
public final class RamonAudioModule: Module {
  private var player: AVAudioPlayer?
  private var queue: [(URL, Bool)] = []
  private let fin = FinDelegate()
  private var soltar: DispatchWorkItem?

  public func definition() -> ModuleDefinition {
    Name("RamonAudio")

    Function("outputs") { () -> [[String: String]] in
      return AVAudioSession.sharedInstance().currentRoute.outputs.map { port in
        ["type": port.portType.rawValue, "name": port.portName]
      }
    }

    Function("otherAudioPlaying") { () -> Bool in
      return AVAudioSession.sharedInstance().isOtherAudioPlaying
    }

    Function("play") { (uri: String, duck: Bool) -> Void in
      let url: URL? = uri.hasPrefix("file:") ? URL(string: uri) : URL(fileURLWithPath: uri)
      guard let u = url else { return }
      DispatchQueue.main.async { self.enqueue(u, duck) }
    }

    Function("stop") { () -> Void in
      DispatchQueue.main.async {
        self.queue.removeAll()
        self.player?.stop()
        self.player = nil
        self.release(after: 0)
      }
    }

    OnCreate {
      self.fin.onEnd = { [weak self] in self?.next() }
    }
  }

  private func enqueue(_ url: URL, _ duck: Bool) {
    if let p = player, p.isPlaying { queue.append((url, duck)); return }
    start(url, duck)
  }

  private func start(_ url: URL, _ duck: Bool) {
    soltar?.cancel(); soltar = nil
    let s = AVAudioSession.sharedInstance()
    do {
      let opts: AVAudioSession.CategoryOptions = duck ? [.duckOthers, .interruptSpokenAudioAndMixWithOthers] : [.mixWithOthers]
      try s.setCategory(.playback, mode: .voicePrompt, options: opts)
      try s.setActive(true)
      let p = try AVAudioPlayer(contentsOf: url)
      p.delegate = fin
      p.prepareToPlay()
      p.play()
      player = p
    } catch {
      player = nil
      next()
    }
  }

  private func next() {
    if !queue.isEmpty { let (u, d) = queue.removeFirst(); start(u, d); return }
    player = nil
    release(after: 1.2)   // con el pitido continuo en rojo no suelta entre pitido y pitido
  }

  private func release(after s: Double) {
    soltar?.cancel()
    let w = DispatchWorkItem {
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
    soltar = w
    DispatchQueue.main.asyncAfter(deadline: .now() + s, execute: w)
  }
}

final class FinDelegate: NSObject, AVAudioPlayerDelegate {
  var onEnd: (() -> Void)?
  func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) { onEnd?() }
  func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) { onEnd?() }
}
