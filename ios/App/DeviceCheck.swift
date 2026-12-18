import XCTest

final class DeviceCheck: XCTestCase {
    @MainActor
    func testTouchDrive() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["XIANG_DEVICE_CHECK"] = "1"
        app.launch()
        func shot(_ title: String) {
            let item = XCTAttachment(screenshot: app.screenshot())
            item.name = title
            item.lifetime = .keepAlways
            add(item)
        }
        func button(_ label: String) throws -> XCUIElement {
            let b = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
            guard b.waitForExistence(timeout: 12) && b.isHittable else {
                shot("missing-" + label)
                XCTFail("Missing on-screen control " + label)
                throw NSError(domain: "Xiang", code: 1)
            }
            return b
        }
        sleep(5)
        shot("01-menu")
        try button("进入长沙").tap()
        sleep(3)
        shot("02-city")
        try button("油门").press(forDuration: 2.8)
        shot("03-speed")
        try button("刹车").press(forDuration: 2.2)
        sleep(2)
        shot("04-brake")
        try button("下车").tap()
        _ = try button("跳跃")
        shot("05-walk")
        try button("手机").tap()
        _ = try button("城市图鉴")
        shot("06-phone")
        try button("收起").tap()
        _ = try button("跳跃")
        sleep(5)
    }
}
