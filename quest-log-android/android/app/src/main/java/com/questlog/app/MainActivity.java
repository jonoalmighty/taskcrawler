package com.questlog.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuestWidgetPlugin.class); // lets app.js talk to the widget
        registerPlugin(LiveUpdatePlugin.class);  // downloads new web files from Netlify (updater.js)
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
