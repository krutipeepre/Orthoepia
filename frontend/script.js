
const micBtn = document.getElementById("micBtn");
const sendBtn = document.getElementById("sendBtn");
const messageInput = document.getElementById("messageInput");
const chatMessages = document.getElementById("chatMessages");
const statusText = document.querySelector(".connection-status");

const API_URL = "http://127.0.0.1:8000/chat";

// ==========================================
// 1. SPEECH RECOGNITION
// ==========================================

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
        
        if (statusText.textContent === "Listening...") {
            statusText.textContent = "Ready";
        }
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


// ==========================================
// 2. MARKDOWN FORMATTING
// ==========================================

// Escape HTML to prevent unwanted HTML injection
function escapeHTML(text) {
    return text.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// Format bold, italic and inline code
function formatInline(text) {
    let html = escapeHTML(text);

    html = html.replace(
        /`([^`]+)`/g,
        "<code>$1</code>"
    );

    html = html.replace(
        /\*\*(.*?)\*\*/g,
        "<strong>$1</strong>"
    );

    html = html.replace(
        /\*(.*?)\*/g,
        "<em>$1</em>"
    );

    return html;
}


// Format complete Gemini response
function formatMessage(text) {
    const lines = text.split(/\r?\n/);

    let html = "";
    let paragraph = [];
    let listType = null;

    function closeParagraph() {
        if (paragraph.length > 0) {
            html += `<p>${paragraph.map(formatInline).join(" ")}</p>`;
            paragraph = [];
        }
    }

    function closeList() {
        if (listType) {
            html += listType === "ul" ? "</ul>" : "</ol>";
            listType = null;
        }
    }

    for (const line of lines) {
        const trimmed = line.trim();

        // Empty line
        if (!trimmed) {
            closeParagraph();
            closeList();
            continue;
        }

        // Headings
        const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();

            const level = heading[1].length + 1;

            html += `<h${level}>${formatInline(heading[2])}</h${level}>`;
            continue;
        }

        // Bullet points
        const bullet = trimmed.match(/^[-*•]\s+(.+)$/);

        if (bullet) {
            closeParagraph();

            if (listType !== "ul") {
                closeList();
                html += "<ul>";
                listType = "ul";
            }

            html += `<li>${formatInline(bullet[1])}</li>`;
            continue;
        }

        // Numbered lists
        const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);

        if (numbered) {
            closeParagraph();

            if (listType !== "ol") {
                closeList();
                html += "<ol>";
                listType = "ol";
            }

            html += `<li>${formatInline(numbered[1])}</li>`;
            continue;
        }

        closeList();
        paragraph.push(trimmed);
    }

    closeParagraph();
    closeList();

    return html;
}


// ==========================================
// 3. DISPLAY CHAT MESSAGES
// ==========================================

function addMessage(text, sender) {
    const message = document.createElement("div");

    message.classList.add(
        "message",
        sender === "user" ? "user-message" : "assistant-message"
    );

    if (sender === "assistant") {
        message.innerHTML = formatMessage(text);
    } else {
        message.textContent = text;
    }

    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    return message;
}


// ==========================================
// 4. SEND MESSAGE TO GEMINI
// ==========================================

async function sendMessage() {
    const text = messageInput.value.trim();

    if (!text || sendBtn.disabled) return;

    // Display user's message
    addMessage(text, "user");

    // Clear input
    messageInput.value = "";

    // Disable send button
    sendBtn.disabled = true;
    statusText.textContent = "Thinking...";

    // Display loading message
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
            const errorData = await response.json();

            throw new Error(
                errorData.detail || `Server error: ${response.status}`
            );
        }

        const data = await response.json();

        if (!data.reply) {
            throw new Error("Empty response received from Gemini.");
        }

        // Replace loading message with formatted reply
        loadingMessage.innerHTML = formatMessage(data.reply);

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


// ==========================================
// 5. SEND BUTTON
// ==========================================

sendBtn.addEventListener("click", sendMessage);


// ==========================================
// 6. KEYBOARD SHORTCUTS
// ==========================================

// Enter = Send
// Shift + Enter = New line

messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});
