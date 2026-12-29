package com.mintcore.automation;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

@CapacitorPlugin(
    name = "NativeSpeech",
    permissions = {
        @Permission(
            alias = "microphone",
            strings = { Manifest.permission.RECORD_AUDIO }
        )
    }
)
public class NativeSpeechPlugin extends Plugin {

    private SpeechRecognizer speechRecognizer;
    private PluginCall activeCall;

    @PluginMethod
    public void startListening(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermsCallback");
            return;
        }
        beginRecognition(call);
    }

    @PermissionCallback
    private void micPermsCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            beginRecognition(call);
        } else {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("error", "NATIVE_SPEECH_ERROR: not-allowed");
            call.resolve(fail);
        }
    }

    private void destroyRecognizer() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    private String mapSpeechError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "NATIVE_SPEECH_ERROR: no-speech";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "NATIVE_SPEECH_ERROR: not-allowed";
            case SpeechRecognizer.ERROR_AUDIO:
                return "NATIVE_SPEECH_ERROR: audio-capture";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "NATIVE_SPEECH_ERROR: network";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "NATIVE_SPEECH_ERROR: busy";
            case SpeechRecognizer.ERROR_CLIENT:
                return "NATIVE_SPEECH_ERROR: client";
            default:
                return "NATIVE_SPEECH_ERROR: code-" + error;
        }
    }

    private void beginRecognition(PluginCall call) {
        if (getActivity() == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("error", "NATIVE_SPEECH_ERROR: activity-unavailable");
            call.resolve(fail);
            return;
        }

        String language = call.getString("language", "hi-IN");
        if (language == null || language.trim().isEmpty()) {
            language = "hi-IN";
        }
        final String finalLanguage = language.trim();

        getActivity().runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                JSObject fail = new JSObject();
                fail.put("ok", false);
                fail.put("error", "NATIVE_SPEECH_ERROR: Speech recognition not available on this device");
                call.resolve(fail);
                return;
            }

            if (activeCall != null) {
                JSObject aborted = new JSObject();
                aborted.put("ok", false);
                aborted.put("error", "NATIVE_SPEECH_ERROR: aborted");
                activeCall.resolve(aborted);
                activeCall = null;
            }

            destroyRecognizer();
            activeCall = call;

            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {}

                @Override
                public void onError(int error) {
                    PluginCall current = activeCall;
                    activeCall = null;
                    destroyRecognizer();
                    if (current != null) {
                        JSObject fail = new JSObject();
                        fail.put("ok", false);
                        fail.put("error", mapSpeechError(error));
                        current.resolve(fail);
                    }
                }

                @Override
                public void onResults(Bundle results) {
                    PluginCall current = activeCall;
                    activeCall = null;
                    destroyRecognizer();
                    if (current == null) return;

                    ArrayList<String> matches = results != null
                        ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        : null;
                    String transcript = (matches != null && !matches.isEmpty())
                        ? matches.get(0).trim()
                        : "";

                    if (transcript.isEmpty()) {
                        JSObject fail = new JSObject();
                        fail.put("ok", false);
                        fail.put("error", "NATIVE_SPEECH_ERROR: no-speech");
                        current.resolve(fail);
                    } else {
                        JSObject success = new JSObject();
                        success.put("ok", true);
                        success.put("transcript", transcript);
                        current.resolve(success);
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {}

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            );
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, finalLanguage);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);

            try {
                speechRecognizer.startListening(intent);
            } catch (Exception ex) {
                activeCall = null;
                destroyRecognizer();
                JSObject fail = new JSObject();
                fail.put("ok", false);
                fail.put(
                    "error",
                    "NATIVE_SPEECH_ERROR: " + (ex.getMessage() != null ? ex.getMessage() : "start-failed")
                );
                call.resolve(fail);
            }
        });
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        if (getActivity() == null) {
            call.resolve();
            return;
        }
        getActivity().runOnUiThread(() -> {
            destroyRecognizer();
            if (activeCall != null) {
                JSObject aborted = new JSObject();
                aborted.put("ok", false);
                aborted.put("error", "NATIVE_SPEECH_ERROR: aborted");
                activeCall.resolve(aborted);
                activeCall = null;
            }
            call.resolve();
        });
    }
}
