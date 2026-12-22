package hu.nolagspace.unofficial;

import android.app.Activity;
import android.os.Bundle;

/**
 * Receives the installer's result for Updater and closes at once (it shows nothing).
 * Not exported: the result contains an intent that we start, so no other app may send one.
 * MainActivity is exported, so it must never handle this.
 */
public final class InstallStatusActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState == null) Updater.onInstallStatus(this, getIntent());
        finish();
    }
}
