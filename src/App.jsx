import React, { useState, useEffect, useRef } from 'react';
import { Send, User, Brain, AlertCircle, CheckCircle, XCircle } from 'lucide-react';

const EmotionDetectorGame = () => {
  const [gameState, setGameState] = useState('intro');
  const [selectedSuspect, setSelectedSuspect] = useState(null);
  const [messages, setMessages] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [emotionAnalysis, setEmotionAnalysis] = useState(null);
  const [suspectStates, setSuspectStates] = useState({});
  const messagesEndRef = useRef(null);

  const caseInfo = {
    title: "Le Vol du Diamant Bleu",
    description: "Un diamant rare d'une valeur de 2 millions d'euros a disparu du musée hier soir. Trois personnes étaient présentes dans le bâtiment.",
    solution: "Emma" // Le coupable réel
  };

  const suspects = [
    {
      id: 'emma',
      name: 'Emma Laurent',
      role: 'Gardienne de nuit',
      avatar: '👩‍💼',
      background: 'Emma travaille au musée depuis 5 ans. Elle était de garde cette nuit-là.',
      secret: 'Elle a volé le diamant pour payer les dettes de jeu de son frère. Elle est nerveuse et défensive.',
      personality: 'Nerveuse, devient agressive quand on insiste, évite le contact visuel dans les questions directes'
    },
    {
      id: 'marc',
      name: 'Marc Dubois',
      role: 'Technicien de sécurité',
      avatar: '👨‍🔧',
      background: 'Marc est responsable des caméras de surveillance. Il était là pour une maintenance.',
      secret: "Il n'a rien fait mais il dormait pendant son service et a peur de perdre son emploi.",
      personality: 'Anxieux à cause de sa négligence, mais honnête. Transpire quand on parle de son travail.'
    },
    {
      id: 'sophie',
      name: 'Sophie Martin',
      role: 'Conservatrice',
      avatar: '👩‍🎨',
      background: 'Sophie est la conservatrice en chef. Elle faisait un inventaire tardif.',
      secret: "Elle sait qu'Emma a des problèmes d'argent mais ne veut pas accuser sans preuves.",
      personality: 'Calme et professionnelle, mais protectrice envers son équipe. Mesure ses mots.'
    }
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const startGame = () => {
    setGameState('suspects');
  };

  const selectSuspect = (suspect) => {
    setSelectedSuspect(suspect);
    setMessages([{
      type: 'system',
      content: `Vous interrogez maintenant ${suspect.name} (${suspect.role}). Posez vos questions pour détecter les émotions et découvrir la vérité.`
    }]);
    setGameState('interrogation');
  };

  const analyzeEmotion = async (suspectResponse) => {
    try {
      const analysisPrompt = `Analyse cette réponse d'un suspect et détecte les émotions. Réponds UNIQUEMENT avec un JSON valide, sans texte supplémentaire, sans backticks:

{
  "primaryEmotion": "une émotion parmi: calme, nerveux, défensif, anxieux, confiant, évasif, agressif, honnête",
  "intensity": un nombre entre 1 et 10,
  "microExpressions": ["expression1", "expression2"],
  "suspicionLevel": un nombre entre 0 et 100,
  "analysis": "Une brève analyse de 2 phrases maximum"
}

Réponse du suspect: "${suspectResponse}"`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 500,
          messages: [{ role: "user", content: analysisPrompt }]
        })
      });

      const data = await response.json();
      let analysisText = data.content[0].text.trim();
      analysisText = analysisText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      return JSON.parse(analysisText);
    } catch (error) {
      console.error("Erreur analyse émotion:", error);
      return {
        primaryEmotion: "incertain",
        intensity: 5,
        microExpressions: ["difficile à lire"],
        suspicionLevel: 50,
        analysis: "Analyse impossible à ce moment."
      };
    }
  };

  const sendMessage = async () => {
    if (!userInput.trim() || isLoading) return;

    const question = userInput;
    setUserInput('');
    setIsLoading(true);

    setMessages(prev => [...prev, {
      type: 'user',
      content: question
    }]);

    try {
      const conversationHistory = messages
        .filter(m => m.type === 'user' || m.type === 'suspect')
        .map(m => ({
          role: m.type === 'user' ? 'user' : 'assistant',
          content: m.content
        }));

      const systemPrompt = `Tu es ${selectedSuspect.name}, ${selectedSuspect.role}.

CONTEXTE DU CRIME:
${caseInfo.description}

TON PROFIL COMPLET:
${selectedSuspect.background}
${selectedSuspect.secret}
${selectedSuspect.personality}

INSTRUCTIONS CRITIQUES - TU DOIS ABSOLUMENT:
${selectedSuspect.id === 'emma' ? `
- Tu ES coupable. Tu as volé le diamant.
- Commence CALME mais deviens NERVEUSE et DÉFENSIVE si on insiste
- ÉVITE de répondre directement aux questions sur tes activités exactes
- Utilise des phrases comme "Je... je ne me souviens pas exactement" ou "Pourquoi vous me demandez ça?"
- JAMAIS d'aveux directs, mais montre des signes de stress croissant
- Détourne la conversation, accuse peut-être les autres subtilement
` : selectedSuspect.id === 'marc' ? `
- Tu es INNOCENT mais tu dormais pendant ton service
- Tu es ANXIEUX et TRANSPIRANT car tu as peur de perdre ton emploi
- AVOUE que tu dormais si on insiste beaucoup (après 3-4 questions pressantes)
- Dis des choses comme "J'étais... euh... je surveillais les écrans..."
- Montre de la nervosité mais pour une raison différente du vol
` : `
- Tu es INNOCENTE et tu sais qu'Emma a des problèmes d'argent
- Tu es CALME et PROFESSIONNELLE mais PROTECTRICE de ton équipe
- HÉSITE à accuser Emma directement
- Si on insiste beaucoup, mentionne les difficultés financières d'Emma
- Reste mesurée: "Je ne voudrais pas accuser sans preuves..."
`}

Réponds EN FRANÇAIS en 2-4 phrases maximum, en incarnant vraiment ce personnage avec ses émotions du moment.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 300,
          messages: [
            { role: "user", content: systemPrompt },
            ...conversationHistory,
            { role: "user", content: question }
          ]
        })
      });

      const data = await response.json();
      const suspectResponse = data.content[0].text;

      setMessages(prev => [...prev, {
        type: 'suspect',
        content: suspectResponse
      }]);

      const emotion = await analyzeEmotion(suspectResponse);
      setEmotionAnalysis(emotion);

      setSuspectStates(prev => ({
        ...prev,
        [selectedSuspect.id]: {
          questionsAsked: (prev[selectedSuspect.id]?.questionsAsked || 0) + 1,
          highestSuspicion: Math.max(prev[selectedSuspect.id]?.highestSuspicion || 0, emotion.suspicionLevel)
        }
      }));

    } catch (error) {
      console.error("Erreur:", error);
      setMessages(prev => [...prev, {
        type: 'system',
        content: "Erreur de communication. Réessayez."
      }]);
    }

    setIsLoading(false);
  };

  const makeAccusation = (suspectId) => {
    const isCorrect = suspectId === caseInfo.solution.toLowerCase();
    setGameState(isCorrect ? 'win' : 'lose');
  };

  const getEmotionColor = (emotion) => {
    const colors = {
      calme: 'text-blue-400',
      nerveux: 'text-yellow-400',
      défensif: 'text-orange-400',
      anxieux: 'text-red-400',
      confiant: 'text-green-400',
      évasif: 'text-purple-400',
      agressif: 'text-red-600',
      honnête: 'text-green-500'
    };
    return colors[emotion] || 'text-gray-400';
  };

  if (gameState === 'intro') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8 flex items-center justify-center">
        <div className="max-w-2xl bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-purple-500/30">
          <div className="text-center mb-8">
            <Brain className="w-20 h-20 mx-auto mb-4 text-purple-400 animate-pulse" />
            <h1 className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400 mb-4">
              Emotion Detective
            </h1>
            <p className="text-xl text-purple-300">Détecteur d'Émotions par IA</p>
          </div>
          
          <div className="bg-slate-900/50 rounded-xl p-6 mb-6 border border-purple-500/20">
            <h2 className="text-2xl font-bold text-purple-300 mb-3">{caseInfo.title}</h2>
            <p className="text-gray-300 leading-relaxed">{caseInfo.description}</p>
          </div>

          <div className="bg-slate-900/50 rounded-xl p-6 mb-6 border border-blue-500/20">
            <h3 className="text-lg font-bold text-blue-300 mb-3">🎯 Votre Mission:</h3>
            <ul className="text-gray-300 space-y-2">
              <li>• Interrogez les trois suspects</li>
              <li>• Analysez leurs émotions en temps réel</li>
              <li>• Détectez qui ment et qui dit la vérité</li>
              <li>• Accusez le bon coupable !</li>
            </ul>
          </div>

          <button
            onClick={startGame}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 px-8 rounded-xl transition transform hover:scale-105 shadow-lg"
          >
            Commencer l'Enquête
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'suspects') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-purple-300 mb-4">Choisissez un Suspect à Interroger</h1>
            <p className="text-gray-400">Cliquez sur un suspect pour commencer l'interrogatoire</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mb-8">
            {suspects.map(suspect => {
              const state = suspectStates[suspect.id];
              return (
                <div
                  key={suspect.id}
                  onClick={() => selectSuspect(suspect)}
                  className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-6 cursor-pointer transform hover:scale-105 transition border border-purple-500/30 hover:border-purple-500"
                >
                  <div className="text-6xl text-center mb-4">{suspect.avatar}</div>
                  <h3 className="text-2xl font-bold text-purple-300 text-center mb-2">{suspect.name}</h3>
                  <p className="text-purple-400 text-center mb-4 text-sm">{suspect.role}</p>
                  <p className="text-gray-400 text-sm mb-4">{suspect.background}</p>
                  
                  {state && (
                    <div className="bg-slate-900/50 rounded-lg p-3 text-sm">
                      <div className="text-gray-400">Questions posées: {state.questionsAsked}</div>
                      <div className="text-yellow-400">Suspicion max: {state.highestSuspicion}%</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-6 border border-red-500/30">
            <h3 className="text-xl font-bold text-red-400 mb-4 flex items-center">
              <AlertCircle className="mr-2" />
              Prêt à Accuser?
            </h3>
            <p className="text-gray-300 mb-4">Si vous pensez savoir qui est le coupable, accusez-le maintenant:</p>
            <div className="flex gap-4">
              {suspects.map(suspect => (
                <button
                  key={suspect.id}
                  onClick={() => makeAccusation(suspect.id)}
                  className="flex-1 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white font-bold py-3 px-4 rounded-xl transition"
                >
                  Accuser {suspect.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'interrogation') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-4 h-screen max-h-screen">
          
          {/* Colonne de gauche - Info suspect */}
          <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500/30 overflow-y-auto">
            <div className="text-6xl text-center mb-4">{selectedSuspect.avatar}</div>
            <h2 className="text-2xl font-bold text-purple-300 text-center mb-2">{selectedSuspect.name}</h2>
            <p className="text-purple-400 text-center mb-4">{selectedSuspect.role}</p>
            <p className="text-gray-400 text-sm mb-6">{selectedSuspect.background}</p>

            {emotionAnalysis && (
              <div className="bg-slate-900/50 rounded-xl p-4 mb-4 border border-purple-500/20">
                <h3 className="text-lg font-bold text-purple-300 mb-3 flex items-center">
                  <Brain className="mr-2" />
                  Analyse Émotionnelle
                </h3>
                
                <div className="space-y-3">
                  <div>
                    <span className="text-gray-400 text-sm">Émotion Principale:</span>
                    <div className={`text-xl font-bold ${getEmotionColor(emotionAnalysis.primaryEmotion)}`}>
                      {emotionAnalysis.primaryEmotion.toUpperCase()}
                    </div>
                  </div>

                  <div>
                    <span className="text-gray-400 text-sm">Intensité:</span>
                    <div className="flex items-center mt-1">
                      <div className="flex-1 bg-slate-700 rounded-full h-3 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-blue-500 to-purple-500 h-full transition-all duration-500"
                          style={{width: `${emotionAnalysis.intensity * 10}%`}}
                        />
                      </div>
                      <span className="ml-2 text-purple-400 font-bold">{emotionAnalysis.intensity}/10</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-gray-400 text-sm">Micro-expressions:</span>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {emotionAnalysis.microExpressions.map((exp, i) => (
                        <span key={i} className="bg-purple-900/50 text-purple-300 px-2 py-1 rounded text-xs">
                          {exp}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-gray-400 text-sm">Niveau de Suspicion:</span>
                    <div className="flex items-center mt-1">
                      <div className="flex-1 bg-slate-700 rounded-full h-3 overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${
                            emotionAnalysis.suspicionLevel > 70 ? 'bg-red-500' :
                            emotionAnalysis.suspicionLevel > 40 ? 'bg-yellow-500' :
                            'bg-green-500'
                          }`}
                          style={{width: `${emotionAnalysis.suspicionLevel}%`}}
                        />
                      </div>
                      <span className="ml-2 text-yellow-400 font-bold">{emotionAnalysis.suspicionLevel}%</span>
                    </div>
                  </div>

                  <div className="bg-slate-800/50 rounded p-3 mt-3">
                    <p className="text-gray-300 text-sm italic">{emotionAnalysis.analysis}</p>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setGameState('suspects')}
              className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-4 rounded-xl transition"
            >
              ← Retour aux Suspects
            </button>
          </div>

          {/* Colonne centrale - Chat */}
          <div className="md:col-span-2 bg-slate-800/50 backdrop-blur-lg rounded-2xl border border-purple-500/30 flex flex-col">
            <div className="p-4 border-b border-purple-500/30">
              <h3 className="text-xl font-bold text-purple-300">Interrogatoire en Cours</h3>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-xl p-4 ${
                    msg.type === 'user' ? 'bg-purple-600 text-white' :
                    msg.type === 'suspect' ? 'bg-slate-700 text-gray-200' :
                    'bg-blue-900/50 text-blue-200 text-center w-full'
                  }`}>
                    {msg.type === 'user' && <User className="inline mr-2" size={16} />}
                    {msg.content}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-700 rounded-xl p-4 text-gray-400">
                    <div className="flex space-x-2">
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-purple-500/30">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Posez votre question..."
                  className="flex-1 bg-slate-700 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  disabled={isLoading}
                />
                <button
                  onClick={sendMessage}
                  disabled={isLoading || !userInput.trim()}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition flex items-center"
                >
                  <Send size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'win') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-900 via-emerald-900 to-slate-900 p-8 flex items-center justify-center">
        <div className="max-w-2xl bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-green-500/30 text-center">
          <CheckCircle className="w-24 h-24 mx-auto mb-6 text-green-400" />
          <h1 className="text-5xl font-bold text-green-400 mb-4">Affaire Résolue !</h1>
          <p className="text-2xl text-gray-300 mb-6">
            Vous avez correctement identifié le coupable : Emma Laurent !
          </p>
          <div className="bg-slate-900/50 rounded-xl p-6 mb-6 text-left">
            <h3 className="text-xl font-bold text-green-300 mb-3">La Vérité:</h3>
            <p className="text-gray-300 leading-relaxed">
              Emma avait volé le diamant pour payer les dettes de jeu importantes de son frère. 
              Votre détection des émotions a révélé sa nervosité croissante et son comportement défensif. 
              Excellent travail de détective !
            </p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold py-4 px-8 rounded-xl transition transform hover:scale-105"
          >
            Rejouer
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'lose') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-orange-900 to-slate-900 p-8 flex items-center justify-center">
        <div className="max-w-2xl bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-red-500/30 text-center">
          <XCircle className="w-24 h-24 mx-auto mb-6 text-red-400" />
          <h1 className="text-5xl font-bold text-red-400 mb-4">Mauvaise Accusation</h1>
          <p className="text-2xl text-gray-300 mb-6">
            Vous avez accusé la mauvaise personne...
          </p>
          <div className="bg-slate-900/50 rounded-xl p-6 mb-6 text-left">
            <h3 className="text-xl font-bold text-red-300 mb-3">Le vrai coupable était:</h3>
            <p className="text-gray-300 leading-relaxed">
              <strong className="text-red-400">Emma Laurent</strong> avait volé le diamant pour payer les dettes de jeu de son frère. 
              Il fallait détecter sa nervosité croissante et son comportement de plus en plus défensif lors de l'interrogatoire.
            </p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white font-bold py-4 px-8 rounded-xl transition transform hover:scale-105"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }
};

export default EmotionDetectorGame;