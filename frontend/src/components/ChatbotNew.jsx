import React, { useState, useRef } from 'react';

// --- Global Configuration ---
const MODEL_NAME = "llama-3.1-8b-instant";
const apiKey = import.meta.env.VITE_GROQ_API_KEY || "your-api-key-here";
const apiUrl = "https://api.groq.com/openai/v1/chat/completions";

// Feature definitions
const FEATURES = [
  { id: 'mindmap', name: 'Create Mind Map', icon: '🧠', color: 'from-purple-500 to-pink-500' },
  { id: 'summarization', name: 'Summarization', icon: '📊', color: 'from-blue-500 to-cyan-500' },
  { id: 'question', name: 'Question Analysis', icon: '❓', color: 'from-green-500 to-emerald-500' },
  { id: 'tchart', name: 'T-Chart', icon: '📋', color: 'from-yellow-500 to-orange-500' },
  { id: 'quiz', name: 'Quiz Creation', icon: '🎯', color: 'from-red-500 to-pink-500' },
  { id: 'studyplan', name: 'Study Plan', icon: '📅', color: 'from-indigo-500 to-purple-500' },
  { id: 'doubt', name: 'Doubt Explanation', icon: '💡', color: 'from-teal-500 to-cyan-500' },
];

export default function ChatbotNew() {
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [isSplitView, setIsSplitView] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [mindMapData, setMindMapData] = useState(null);
  const visualizationRef = useRef(null);

  // Get system prompt based on feature
  const getSystemPrompt = (featureId) => {
    const prompts = {
      mindmap: `You are a specialized knowledge structuring engine designed to output Mind Map data in a strict JSON format. You MUST analyze the user's input content and generate a single JSON object. DO NOT include any text outside of the JSON structure.

The JSON object MUST strictly adhere to the following schema:
{
  "centralIdea": "string (A concise main topic, 5-10 words)",
  "branches": [
    {
      "topic": "string (A high-level theme or category)",
      "subTopics": [
        "string (Detail related to the topic, 5-15 words)",
        "string (Detail related to the topic, 5-15 words)",
        "string (Detail related to the topic, 5-15 words)"
      ]
    }
  ]
}`,
      summarization: "You are a professional research assistant. Provide a comprehensive summary of the given content in a clear, structured format.",
      question: "You are an expert academic tutor. Analyze the question and provide a detailed breakdown with key concepts and approach.",
      tchart: "You are an analytical assistant. Create a T-Chart comparing pros/cons or two aspects of the given topic.",
      quiz: "You are an assessment specialist. Generate 5 challenging multiple-choice questions with answers.",
      studyplan: "You are an academic planner. Create a detailed study plan based on the given subject and goals.",
      doubt: "You are a patient professor. Explain the concept clearly with examples and analogies.",
    };
    return prompts[featureId] || "You are a helpful assistant.";
  };

  // Call Groq API
  const callGroqAPI = async (prompt, featureId) => {
    const requestBody = {
      model: MODEL_NAME,
      messages: [
        { role: "system", content: getSystemPrompt(featureId) },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 2000,
    };

    // Add JSON mode for mind map
    if (featureId === 'mindmap') {
      requestBody.response_format = { type: "json_object" };
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  };

  // Handle feature selection
  const handleFeatureSelect = (feature) => {
    setSelectedFeature(feature);
    setMessages([]);
    setUserInput('');
    setMindMapData(null);
    setIsSplitView(false);
  };

  // Handle back to features
  const handleBackToFeatures = () => {
    setSelectedFeature(null);
    setIsSplitView(false);
    setMessages([]);
    setUserInput('');
    setMindMapData(null);
  };

  // Handle generate/send
  const handleGenerate = async () => {
    if (!userInput.trim()) return;

    const userMessage = { role: 'user', content: userInput };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await callGroqAPI(userInput, selectedFeature.id);

      // For mind map, trigger split view and parse JSON
      if (selectedFeature.id === 'mindmap') {
        setIsSplitView(true);
        try {
          const jsonData = JSON.parse(response);
          setMindMapData(jsonData);
        } catch (e) {
          console.error('Failed to parse mind map JSON:', e);
          setMessages(prev => [...prev, { role: 'assistant', content: 'Error: Invalid JSON response from API' }]);
        }
      } else {
        // Standard chat response
        setMessages(prev => [...prev, { role: 'assistant', content: response }]);
      }
    } catch (error) {
      console.error('API Error:', error);
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${error.message}` }]);
    } finally {
      setIsLoading(false);
      setUserInput('');
    }
  };

  // Download mind map as PDF
  const downloadMindMapPDF = async () => {
    if (!visualizationRef.current) return;

    try {
      // Check if html2canvas is available
      if (typeof window.html2canvas === 'undefined') {
        alert('PDF export library not loaded. Please add html2canvas and jsPDF to your index.html');
        return;
      }

      const canvas = await window.html2canvas(visualizationRef.current);
      const imgData = canvas.toDataURL('image/png');

      // Check if jsPDF is available
      if (typeof window.jspdf === 'undefined') {
        // Fallback: download as PNG
        const link = document.createElement('a');
        link.download = 'mindmap.png';
        link.href = imgData;
        link.click();
        return;
      }

      const pdf = new window.jspdf.jsPDF();
      const imgWidth = 190;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight);
      pdf.save('mindmap.pdf');
    } catch (error) {
      console.error('Download error:', error);
      alert('Failed to download. Error: ' + error.message);
    }
  };

  // Render mind map visualization
  const renderMindMap = () => {
    if (!mindMapData) return null;

    return (
      <div ref={visualizationRef} className="p-8 bg-white">
        {/* Central Idea */}
        <div className="text-center mb-12">
          <div className="inline-block px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-2xl shadow-lg text-2xl font-bold">
            {mindMapData.centralIdea}
          </div>
        </div>

        {/* Branches */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {mindMapData.branches?.map((branch, idx) => (
            <div key={idx} className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-6 shadow-md border-2 border-purple-200">
              <h3 className="text-xl font-bold text-purple-700 mb-4 flex items-center">
                <span className="w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center mr-3 text-sm">
                  {idx + 1}
                </span>
                {branch.topic}
              </h3>
              <ul className="space-y-2">
                {branch.subTopics?.map((subTopic, subIdx) => (
                  <li key={subIdx} className="flex items-start">
                    <span className="text-purple-500 mr-2">•</span>
                    <span className="text-gray-700">{subTopic}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Initial feature grid view
  if (!selectedFeature) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">UniPrep AI Assistant</h1>
            <p className="text-xl text-gray-600">Choose a feature to get started</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature) => (
              <button
                key={feature.id}
                onClick={() => handleFeatureSelect(feature)}
                className={`p-8 bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border-2 border-transparent hover:border-purple-300`}
              >
                <div className={`text-6xl mb-4 bg-gradient-to-r ${feature.color} bg-clip-text text-transparent`}>
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-gray-900">{feature.name}</h3>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Split view for Mind Map
  if (isSplitView && selectedFeature.id === 'mindmap') {
    return (
      <div className="flex h-screen bg-white">
        {/* Left Panel - Chat */}
        <div className="w-80 flex-shrink-0 border-r border-gray-200 flex flex-col bg-gray-50">
          {/* Header */}
          <div className="p-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
            <button
              onClick={handleBackToFeatures}
              className="mb-3 text-sm flex items-center hover:underline"
            >
              ← Back to Features
            </button>
            <h2 className="text-xl font-bold">{selectedFeature.name}</h2>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, idx) => (
              <div key={idx} className={`${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                <div className={`inline-block max-w-[90%] p-3 rounded-lg ${
                  msg.role === 'user' 
                    ? 'bg-purple-500 text-white' 
                    : 'bg-white border border-gray-200 text-gray-800'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="text-center">
                <div className="inline-block px-4 py-2 bg-gray-200 rounded-lg">
                  <div className="animate-pulse">Generating...</div>
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-4 bg-white border-t border-gray-200">
            <div className="flex space-x-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleGenerate()}
                placeholder="Enter URL or text..."
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                disabled={isLoading}
              />
              <button
                onClick={handleGenerate}
                disabled={isLoading || !userInput.trim()}
                className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Generate
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel - Visualization */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Visualization Header */}
          <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-center">
            <h2 className="text-2xl font-bold text-gray-900">Mind Map Visualization</h2>
            {mindMapData && (
              <button
                onClick={downloadMindMapPDF}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 flex items-center space-x-2"
              >
                <span>⬇️</span>
                <span>Download PDF</span>
              </button>
            )}
          </div>

          {/* Visualization Content */}
          <div className="flex-1 overflow-y-auto bg-gray-50">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                  <p className="text-gray-600">Generating your mind map...</p>
                </div>
              </div>
            ) : mindMapData ? (
              renderMindMap()
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400">
                <div className="text-center">
                  <div className="text-6xl mb-4">🧠</div>
                  <p>Your mind map will appear here</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Standard full-width view for other features
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleBackToFeatures}
              className="text-purple-600 hover:text-purple-700 font-medium"
            >
              ← Back to Features
            </button>
            <div className="h-6 w-px bg-gray-300"></div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center">
              <span className="mr-2">{selectedFeature.icon}</span>
              {selectedFeature.name}
            </h2>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 min-h-[400px] max-h-[600px] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="text-center text-gray-400 py-20">
              <div className="text-6xl mb-4">{selectedFeature.icon}</div>
              <p>Start a conversation...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, idx) => (
                <div key={idx} className={`${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                  <div className={`inline-block max-w-[80%] p-4 rounded-lg ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="text-center">
                  <div className="inline-block px-6 py-3 bg-gray-200 rounded-lg">
                    <div className="animate-pulse">Generating response...</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex space-x-4">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder={`Enter your ${selectedFeature.name.toLowerCase()} request...`}
              className="flex-1 px-6 py-4 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-lg"
              disabled={isLoading}
            />
            <button
              onClick={handleGenerate}
              disabled={isLoading || !userInput.trim()}
              className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 font-semibold"
            >
              <span className="text-2xl">✨</span>
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
