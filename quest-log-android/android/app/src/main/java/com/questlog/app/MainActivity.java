package com.questlog.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuestWidgetPlugin.class); // lets app.js talk to the widget
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
