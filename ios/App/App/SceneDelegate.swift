import UIKit
import AVFoundation
import Capacitor
#if DEBUG
import WebKit

// Enabled only for an explicitly launched local device test. No network or microphone access.
private final class CheckHandler: NSObject, WKScriptMessageHandler {
    weak var owner: DeviceCheckController?
    init(_ owner: DeviceCheckController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.receive(message)
    }
}

private final class DeviceCheckController: CAPBridgeViewController {
    private var report: URL { FileManager.default.temporaryDirectory.appendingPathComponent("xiang-check.jsonl") }

    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        try? Data().write(to: report, options: .atomic)
        let runRoute = ProcessInfo.processInfo.environment["XIANG_ROUTE"] == "1"
        let script = #"""
        (() => {
          window.xiangDeviceCheck = true;
          if (\#(runRoute ? "true" : "false")) {
            let phase="loading", start=0, lap=-1, lastButton, ended=false;
            const hold = key => {
              if (lastButton===key) return;
              const send=(name,kind)=>document.querySelector('[data-hold="'+name+'"]')?.dispatchEvent(
                new PointerEvent(kind,{pointerType:'touch',pointerId:41,bubbles:true,cancelable:true}));
              if(lastButton)send(lastButton,"pointerup");
              if(key)send(key,"pointerdown");
              lastButton=key;
            };
            const step=()=>{
              const g=window.xiang;
              if(!g?.isolated || ended)return;
              const now=performance.now();
              if(!start){
                start=now;
                g.settings.dynamic=false;g.settings.frameLimit=60;g.settings.cameraCar=1;
                Object.assign(g.opt,{hour:17.52,rain:0,wet:.74,cycle:0});
                const quality=document.getElementById("quality");
                quality.selectedIndex=2;quality.dispatchEvent(new Event("change"));
                document.getElementById("play").click();
              }
              const elapsed=now-start,index=Math.floor(elapsed/8000),at=elapsed%8000;
              if(index>=24||document.hidden||!g.menu.active||g.thermal()>=3){
                hold(null);ended=true;g.menu.pause();window.checkStage="stopped";return;
              }
              if(index!==lap){hold(null);g.action("R");lap=index;phase="start"}
              if(phase==="start"&&at>=350)phase="drive";
              if(phase==="drive"&&(g.state.z>=-31||at>=5900))phase="brake";
              if(phase==="brake"&&Math.abs(g.state.speed)<.16)phase="idle";
              hold(phase==="drive"?"KeyW":phase==="brake"?"Service":null);
              window.checkStage=phase+lap;
            };
            addEventListener('xiang-frame',step);
          }
          let frames = [], touches = 0, started = performance.now(), samples = 0;
          const pointer = e => { if (e.isTrusted && e.pointerType === 'touch') touches++ };
          const frame = e => { if (frames.length < 480) frames.push(e.detail.delta) };
          addEventListener('pointerdown', pointer, true);
          addEventListener('xiang-frame', frame);
          function report() {
            const game = window.xiang, audio = game?.menu.audio;
            const data = {
              ms: Math.round(performance.now() - started),
              loading: document.querySelector('#loading')?.textContent?.slice(0,180),
              errors: window.xiangErrors?.slice(-2).map(e=>e.slice(0,300)),
              page: game?.menu.page, mode: game?.mode(), speed: game?.state.speed, z: game?.state.z,
              stats: window.stats, texture: game?.textureReport(), touches, frames,
              phase: window.checkStage, device: document.body?.dataset.device,
              mix: audio?.read(), audio: audio?.ctx.state, audioTime: audio?.ctx.currentTime
            };
            frames = [];
            window.webkit.messageHandlers.xiangCheck.postMessage(JSON.stringify(data));
            if (++samples < 230) setTimeout(report, 1000);
            else {
              removeEventListener('pointerdown', pointer, true);
              removeEventListener('xiang-frame', frame);
            }
          }
          setTimeout(report, 500);
        })()
        """#
        configuration.userContentController.add(CheckHandler(self), name: "xiangCheck")
        configuration.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        return super.webView(with: frame, configuration: configuration)
    }

    func receive(_ message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == "capacitor",
              let text = message.body as? String, text.utf8.count < 32768,
              var record = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any] else { return }
        let audio = AVAudioSession.sharedInstance()
        record["outputs"] = audio.currentRoute.outputs.map { $0.portType.rawValue }
        record["volume"] = audio.outputVolume
        record["thermal"] = ProcessInfo.processInfo.thermalState.rawValue
        do {
            let handle = try FileHandle(forWritingTo: report)
            defer { try? handle.close() }
            try handle.seekToEnd()
            try handle.write(contentsOf: JSONSerialization.data(withJSONObject: record) + Data([10]))
        } catch { NSLog("Xiang device check: %@", error.localizedDescription) }
    }
}
#endif

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        // Use the media route for the game. Only activate with a foreground scene.
        let audio = AVAudioSession.sharedInstance()
        do {
            try audio.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        } catch { NSLog("Xiang audio category: %@", error.localizedDescription) }
        NotificationCenter.default.addObserver(self, selector: #selector(interruption(_:)),
            name: AVAudioSession.interruptionNotification, object: audio)
        window = UIWindow(windowScene: windowScene)
        #if DEBUG
        if ProcessInfo.processInfo.environment["XIANG_DEVICE_CHECK"] == "1" {
            window?.rootViewController = DeviceCheckController()
        } else {
            window?.rootViewController = CAPBridgeViewController()
        }
        #else
        window?.rootViewController = CAPBridgeViewController()
        #endif
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    private func activateAudio() {
        do { try AVAudioSession.sharedInstance().setActive(true) }
        catch { NSLog("Xiang audio activation: %@", error.localizedDescription) }
    }

    func sceneDidBecomeActive(_ scene: UIScene) { activateAudio() }

    func sceneDidEnterBackground(_ scene: UIScene) {
        do { try AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        catch { NSLog("Xiang audio suspension: %@", error.localizedDescription) }
    }

    @objc private func interruption(_ note: Notification) {
        guard let value = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              value == AVAudioSession.InterruptionType.ended.rawValue,
              UIApplication.shared.applicationState == .active else { return }
        activateAudio()
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
