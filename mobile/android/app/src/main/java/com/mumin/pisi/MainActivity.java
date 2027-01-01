package com.mumin.pisi;

import android.os.Bundle;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The repo's own plugins (Pisi Sync secrets in the Android Keystore, opening attachments) are registered before the bridge starts.
        registerPlugin(PisiSecretsPlugin.class);
        registerPlugin(PisiFilesPlugin.class);
        super.onCreate(savedInstanceState);
        // Until the page draws, the WebView shows the splash screen's background (light or dark with the system), so the
        // light theme does not flash dark on start.
        getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.pisi_background));
    }
}
