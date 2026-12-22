import UIKit
import Capacitor

/// Owns the app window under the UIScene life cycle, which apps built with
/// recent iOS SDKs must adopt. UIKit creates the window and the Capacitor
/// bridge view controller from `Main.storyboard` (see
/// `UIApplicationSceneManifest` in Info.plist).
///
/// Under scenes, UIKit delivers opened URLs and user activities (custom
/// scheme deep links such as `pawprints://callback?token=…`, and universal
/// links) to the scene delegate instead of the application delegate, so they
/// are forwarded to Capacitor's `ApplicationDelegateProxy`, which the App
/// plugin listens to for `appUrlOpen`.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    /// A URL or activity that launched the app. It is forwarded once the
    /// scene is active, after the Capacitor bridge and its plugins have
    /// loaded, so the App plugin is observing when it arrives.
    private var pendingURLContexts: Set<UIOpenURLContext> = []
    private var pendingUserActivities: Set<NSUserActivity> = []

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        pendingURLContexts = connectionOptions.urlContexts
        pendingUserActivities = connectionOptions.userActivities
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        let urlContexts = pendingURLContexts
        let userActivities = pendingUserActivities
        pendingURLContexts = []
        pendingUserActivities = []

        forward(urlContexts)
        userActivities.forEach(forward)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        forward(URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        forward(userActivity)
    }

    private func forward(_ urlContexts: Set<UIOpenURLContext>) {
        for context in urlContexts {
            var options: [UIApplication.OpenURLOptionsKey: Any] = [
                .openInPlace: context.options.openInPlace
            ]
            if let sourceApplication = context.options.sourceApplication {
                options[.sourceApplication] = sourceApplication
            }
            if let annotation = context.options.annotation {
                options[.annotation] = annotation
            }
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: options)
        }
    }

    private func forward(_ userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity) { _ in }
    }
}
