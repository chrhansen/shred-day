import ExpoModulesCore
import UIKit

public class DayPhotosModule: Module {
  @MainActor private var transferTime = UIBackgroundTaskIdentifier.invalid

  public func definition() -> ModuleDefinition {
    Name("DayPhotos")
    AsyncFunction("prepare") { (source: URL, directory: URL) in
      try DayPhotoRenderer.prepare(source: source, directory: directory)
    }
    AsyncFunction("beginTransferTime") { () async in
      await MainActor.run {
        guard self.transferTime == .invalid else { return }
        self.transferTime = UIApplication.shared.beginBackgroundTask(withName: "Save ski day photos") {
          self.endTransferTime()
        }
      }
    }
    AsyncFunction("endTransferTime") { () async in
      await MainActor.run { self.endTransferTime() }
    }
  }

  @MainActor private func endTransferTime() {
    guard transferTime != .invalid else { return }
    UIApplication.shared.endBackgroundTask(transferTime)
    transferTime = .invalid
  }
}
