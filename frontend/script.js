
const micBtn = document.getElementById("micBtn");
const sendBtn = document.getElementById("sendBtn");
const messageInput = document.getElementById("messageInput");
const chatMessages = document.getElementById("chatMessages");
const statusText = document.querySelector(".connection-status");

const API_URL = "http://127.0.0.1:8000/chat";

// Browser speech recognition
const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition;
let isListening = false;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
        isListening = true;
        micBtn.textContent = "■ Stop listening";
        statusText.textContent = "Listening...";
    };

    recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";

        for (let i = 0; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;

            if (event.results[i].isFinal) {
                finalText += transcript;
            } else {
                interimText += transcript;
            }
        }

        messageInput.value = finalText + interimText;
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        statusText.textContent = "Microphone unavailable";
    };

    recognition.onend = () => {
        isListening = false;
        micBtn.textContent = "🎙 Speak";
        statusText.textContent = "Ready";
    };

    micBtn.addEventListener("click", () => {
        if (isListening) {
            recognition.stop();
        } else {
            try {
                recognition.start();
            } catch (error) {
                console.error(error);
            }
        }
    });

} else {
    micBtn.disabled = true;
    micBtn.textContent = "Speech recognition unavailable";
    statusText.textContent = "Unsupported browser";
}


// Display messages in conversation
function addMessage(text, sender) {
    const message = document.createElement("div");

    message.classList.add(
        "message",
        sender === "user" ? "user-message" : "assistant-message"
    );

    message.textContent = text;
    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    return message;
}


// Send message to Gemini
async function sendMessage() {
    const text = messageInput.value.trim();

    if (!text || sendBtn.disabled) return;

    addMessage(text, "user");
    messageInput.value = "";

    sendBtn.disabled = true;
    statusText.textContent = "Thinking...";

    const loadingMessage = addMessage(
        "Thinking...",
        "assistant"
    );

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: text
            })
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        loadingMessage.textContent = data.reply;

        statusText.textContent = "Ready";

    } catch (error) {
        console.error("Chat error:", error);

        loadingMessage.textContent =
            "I'm having trouble connecting right now. Please try again.";

        statusText.textContent = "Connection error";

    } finally {
        sendBtn.disabled = false;
        messageInput.focus();
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}


// Send button
sendBtn.addEventListener("click", sendMessage);


// Enter to send, Shift + Enter for a new line
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});
