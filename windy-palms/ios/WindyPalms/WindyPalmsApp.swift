import AVFoundation
import SwiftUI

@main
struct WindyPalmsApp: App {
    init() {
        // Plays along with the player's own music and respects the silent switch.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
        UIApplication.shared.isIdleTimerDisabled = true
    }

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color("Launch"))
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
        }
    }
}
