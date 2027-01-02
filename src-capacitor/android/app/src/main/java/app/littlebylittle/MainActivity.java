package app.littlebylittle;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Our own plugin must be registered before the bridge starts.
        registerPlugin(LittleDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
