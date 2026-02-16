import { useState, useEffect, useRef } from "react";
import React from "react";

export default function ChatDemo() {
  const [messages, setMessages] = useState([
    {
      from: "bot",
      text: "Hej! Jag hjälper dig med frågor om boende, service och felsökning i hemmet.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userInput = input;
    const userMessage = { from: "user", text: userInput };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userInput }),
      });

      const data = await response.json();
      const botReply = data.reply || "Jag kunde tyvärr inte hitta något svar just nu.";
      const sources = data.contextSources?.length
        ? `\n\nKällor: ${data.contextSources.join(", ")}`
        : "";

      const botMessage = { from: "bot", text: `${botReply}${sources}` };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      setMessages((prev) => [...prev, { from: "bot", text: "Något gick fel." }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h1>Botrygg Kundtjänstbot</h1>
      <p style={{ color: "#555" }}>
        Tränad på FAQ, importerade dokument (PDF/Word) och innehåll från botrygg.se. Beskriver även egen felsökning steg för steg.
      </p>

      <div
        style={{
          height: 460,
          overflowY: "auto",
          border: "1px solid #ccc",
          padding: 10,
          borderRadius: 8,
          background: "#fff",
        }}
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              textAlign: msg.from === "bot" ? "left" : "right",
              marginBottom: 8,
              whiteSpace: "pre-wrap",
            }}
          >
            <div
              style={{
                background: msg.from === "bot" ? "#f0f0f0" : "#d0eaff",
                display: "inline-block",
                padding: "8px 12px",
                borderRadius: 8,
                maxWidth: "90%",
              }}
            >
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
        <input
          type="text"
          placeholder="Beskriv ditt problem eller ställ en fråga..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          disabled={loading}
          style={{ flex: 1, padding: 10 }}
        />
        <button onClick={handleSend} disabled={loading} style={{ padding: "10px 16px" }}>
          {loading ? "Skickar..." : "Skicka"}
        </button>
      </div>
    </div>
  );
}
