import assert from "node:assert/strict";
import { test } from "node:test";
import { VoiceCommandProcessor } from "../client/src/lib/voice-commands";

const hindiCommands: {
  phrase: string;
  action: string;
  option?: string;
}[] = [
  { phrase: "दोहराओ", action: "repeat_last" },
  { phrase: "फिर से पढ़ो", action: "repeat_last" },
  { phrase: "रिपीट", action: "repeat_last" },
  { phrase: "सवाल पढ़ो", action: "repeat_last" },
  { phrase: "प्रश्न पढ़ो", action: "repeat_last" },
  { phrase: "रुको", action: "stop_listening" },
  { phrase: "बंद करो", action: "stop_listening" },
  { phrase: "स्टॉप", action: "stop_listening" },
  { phrase: "मदद", action: "show_help" },
  { phrase: "हेल्प", action: "show_help" },
  { phrase: "क्विज़ शुरू करो", action: "start_quiz" },
  { phrase: "स्टार्ट क्विज़", action: "start_quiz" },
  { phrase: "अगला", action: "next_question" },
  { phrase: "अगला सवाल", action: "next_question" },
  { phrase: "नेक्स्ट", action: "next_question" },
  { phrase: "पिछला", action: "previous_question" },
  { phrase: "पिछला सवाल", action: "previous_question" },
  { phrase: "छोड़ो", action: "skip_question" },
  { phrase: "स्किप", action: "skip_question" },
  { phrase: "जमा करो", action: "submit_answer" },
  { phrase: "सबमिट", action: "submit_answer" },
  { phrase: "समझाओ", action: "show_explanation" },
  { phrase: "व्याख्या", action: "show_explanation" },
  { phrase: "निशान लगाओ", action: "mark_question" },
  { phrase: "मार्क करो", action: "mark_question" },
  { phrase: "विकल्प ए", action: "select_option", option: "a" },
  { phrase: "ऑप्शन ए", action: "select_option", option: "a" },
  { phrase: "पहला विकल्प", action: "select_option", option: "a" },
  { phrase: "विकल्प बी", action: "select_option", option: "b" },
  { phrase: "ऑप्शन बी", action: "select_option", option: "b" },
  { phrase: "दूसरा विकल्प", action: "select_option", option: "b" },
  { phrase: "विकल्प सी", action: "select_option", option: "c" },
  { phrase: "ऑप्शन सी", action: "select_option", option: "c" },
  { phrase: "तीसरा विकल्प", action: "select_option", option: "c" },
  { phrase: "विकल्प डी", action: "select_option", option: "d" },
  { phrase: "ऑप्शन डी", action: "select_option", option: "d" },
  { phrase: "चौथा विकल्प", action: "select_option", option: "d" },
  { phrase: "होम", action: "navigate_home" },
  { phrase: "मुख्य पेज", action: "navigate_home" },
  { phrase: "मेरी प्रगति", action: "navigate_analytics" },
  { phrase: "विश्लेषण", action: "navigate_analytics" },
  { phrase: "प्रोफ़ाइल", action: "navigate_profile" },
  { phrase: "डाउनलोड करो", action: "download_pack" },
  { phrase: "सुनना शुरू करो", action: "start_listening" },
  { phrase: "ज्ञान सारथी", action: "activate_ai" },
  { phrase: "हिंदी", action: "set_language", option: "hindi" },
  { phrase: "हिंदी में", action: "set_language", option: "hindi" },
  { phrase: "अंग्रेज़ी", action: "set_language", option: "english" },
  { phrase: "इंग्लिश", action: "set_language", option: "english" },
];

for (const { phrase, action, option } of hindiCommands) {
  test(`matches Hindi voice phrase "${phrase}"`, () => {
    const result = new VoiceCommandProcessor().processCommand(phrase, {
      inQuiz: true,
      currentLanguage: "hindi",
    });

    assert.equal(result?.action, action);
    if (option) {
      assert.equal(
        action === "set_language"
          ? result?.parameters?.language
          : result?.parameters?.option,
        option,
      );
    }
  });
}

test("does not interpret 'please repeat that' as an answer option", () => {
  const result = new VoiceCommandProcessor().processCommand(
    "please repeat that",
    { inQuiz: true },
  );

  assert.equal(result?.action, "repeat_last");
});

test("does not interpret 'banana' as an answer option", () => {
  const result = new VoiceCommandProcessor().processCommand("banana", {
    inQuiz: true,
  });

  assert.equal(result, null);
});

test("does not interpret 'xyz' as a language change", () => {
  const result = new VoiceCommandProcessor().processCommand("xyz", {
    currentLanguage: "english",
  });

  assert.notEqual(result?.action, "set_language");
});

test("does not select an answer from a single Hindi letter", () => {
  const processor = new VoiceCommandProcessor();

  for (const letter of ["ए", "बी", "सी", "डी"]) {
    assert.notEqual(
      processor.processCommand(letter, { inQuiz: true })?.action,
      "select_option",
    );
  }
});

test("still recognizes an existing English answer command", () => {
  const result = new VoiceCommandProcessor().processCommand("option b", {
    inQuiz: true,
  });

  assert.equal(result?.action, "select_option");
  assert.equal(result?.parameters?.option, "b");
});

test("recognizes the Exam Guide navigation command", () => {
  const result = new VoiceCommandProcessor().processCommand("exam guide");

  assert.equal(result?.action, "navigate_guide");
});

test("keeps Profile navigation available by voice", () => {
  const result = new VoiceCommandProcessor().processCommand("profile");

  assert.equal(result?.action, "navigate_profile");
});

test("recognizes global Videos and Notes navigation in English and Hindi", () => {
  const processor = new VoiceCommandProcessor();

  assert.equal(processor.processCommand("videos")?.action, "navigate_videos");
  assert.equal(processor.processCommand("वीडियो")?.action, "navigate_videos");
  assert.equal(processor.processCommand("notes")?.action, "navigate_notes");
  assert.equal(processor.processCommand("नोट्स")?.action, "navigate_notes");
  assert.equal(processor.processCommand("गाइड")?.action, "navigate_guide");
});
