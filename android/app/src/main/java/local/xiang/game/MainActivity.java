package local.xiang.game;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Game loop reacts to OS thermal severity. No device or battery identifiers leave the app.
    private android.os.PowerManager.OnThermalStatusChangedListener heatListener;

    @Override public void onStart() {
        super.onStart();
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
        if (android.os.Build.VERSION.SDK_INT >= 29 && heatListener == null) {
            android.os.PowerManager power = getSystemService(android.os.PowerManager.class);
            heatListener = value -> {
                if (bridge != null) bridge.triggerWindowJSEvent("xiang-thermal", "{\"status\":" + value + "}");
            };
            power.addThermalStatusListener(heatListener);
        }
    }

    @Override public void onStop() {
        if (android.os.Build.VERSION.SDK_INT >= 29 && heatListener != null) {
            getSystemService(android.os.PowerManager.class).removeThermalStatusListener(heatListener);
            heatListener = null;
        }
        super.onStop();
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        WindowInsetsControllerCompat controls = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controls.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controls.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_RUNNING_LOW && bridge != null) {
            bridge.triggerWindowJSEvent("xiang-memory");
        }
    }
}
