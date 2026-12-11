// The level list every page reads. Your own progress lives in progress.js.
//
// Each level has four steps: learn (an interactive page), build (your own project),
// log (a write-up in LOG.md) and boss (a 5-question quiz plus a build check).
// XP per step unless a step sets its own: learn 80, build 120, log 40, boss 60.
// requires: the level that must be cleared first (null = open from the start).
// branch: which skill on the radar the level grows.

window.ZETA_REPO = "https://github.com/vireakpanhaccc/project-code-zeta";

window.ZETA_LEVELS = [
  {
    id: 0,
    title: "Setup",
    tagline: "Python, Git and this site",
    requires: null,
    branch: "MLOps",
    badge: "Git Going",
    skills: ["Python virtual environments", "Git: commit and push", "GitHub Pages"],
    learn: {
      title: "How Git moves your work",
      desc: "Tap through edit, add, commit and push, and guess where your changes go first.",
      page: "learn/00-git.html",
      tasks: ["Play the Git lesson to the end", "Predict where each command sends your changes"]
    },
    build: {
      title: "Set up your workbench",
      desc: "Python, Git and this site, working on your own machine.",
      folder: "levels/00-setup",
      tasks: ["Make a Python virtual environment", "Commit the starter files", "Push to GitHub and turn on Pages"]
    },
    boss: { name: "The Merge Conflict", check: "Your site is live on GitHub Pages" }
  },
  {
    id: 1,
    title: "Math you can see",
    tagline: "Vectors, matrices and gradients: the math every model runs on",
    requires: 0,
    branch: "Math",
    badge: "Matrix Mover",
    skills: [
      "Vectors and matrices as movements of space",
      "Matrix multiplication: one movement after another",
      "Dot product: how alike two vectors are",
      "Derivatives and gradients: which way is downhill",
      "Gradient descent: how every model learns"
    ],
    learn: {
      title: "Matrix playground",
      desc: "Drag the arrows, watch space bend, guess first.",
      tasks: ["Play with 2×2 matrices on a grid", "Predict 5 transforms before you see them", "Watch 3Blue1Brown, linear algebra ch. 1–3"]
    },
    build: {
      title: "NumPy notebook",
      desc: "You write the code. Ask for hints, not answers.",
      folder: "levels/01-math",
      tasks: ["Draw vectors with matplotlib", "Rotate a square with a 2×2 matrix", "Gradient descent on a bowl-shaped function"]
    },
    boss: { name: "The Gradient Golem", check: "Your notebook runs top to bottom" },
    resources: [
      { name: "3Blue1Brown: Essence of linear algebra", url: "https://www.3blue1brown.com/topics/linear-algebra" }
    ]
  },
  {
    id: 2,
    title: "Classic ML from scratch",
    tagline: "Regression and classification with NumPy",
    requires: 1,
    branch: "ML",
    badge: "From Scratch",
    skills: ["Loss functions", "Gradient descent", "Train, dev and test splits"],
    learn: {
      title: "Fit a line by hand",
      desc: "Drag a line through the points and watch the loss change.",
      tasks: ["Fit a line by hand and watch the loss", "Watch StatQuest on linear and logistic regression"]
    },
    build: {
      title: "Regression in NumPy",
      desc: "Linear and logistic regression written from scratch.",
      folder: "levels/02-classic-ml",
      tasks: ["Linear regression with gradient descent", "Logistic regression on a small dataset", "Check both against scikit-learn"]
    },
    boss: { name: "The Overfit Ogre", check: "Your scores match scikit-learn" },
    resources: [
      { name: "StatQuest", url: "https://statquest.org" }
    ]
  },
  {
    id: 3,
    title: "Neural networks from scratch",
    tagline: "Backpropagation you can watch",
    requires: 2,
    branch: "ML",
    badge: "Backprop Brain",
    skills: ["Neurons and layers", "Backpropagation", "A tiny autograd engine"],
    learn: {
      title: "Watch a network learn",
      desc: "Step through backpropagation on a tiny network.",
      tasks: ["Step through backprop on a tiny network", "Watch 3Blue1Brown, neural networks ch. 1–4"]
    },
    build: {
      title: "A tiny autograd engine",
      desc: "Your own gradients, then a network that learns.",
      folder: "levels/03-neural-nets",
      tasks: ["A Value class that tracks gradients", "Train a small network on two spirals", "Plot the loss going down"]
    },
    boss: { name: "The Vanishing Gradient", check: "Your network separates the spirals" },
    resources: [
      { name: "3Blue1Brown: Neural networks", url: "https://www.3blue1brown.com/topics/neural-networks" },
      { name: "Andrej Karpathy: Neural Networks: Zero to Hero", url: "https://karpathy.ai/zero-to-hero.html" }
    ]
  },
  {
    id: 4,
    title: "Transformers",
    tagline: "Tokens, embeddings and attention",
    requires: 3,
    branch: "LLMs",
    badge: "Attention Span",
    skills: ["Tokenizers (Khmer vs English)", "Embeddings", "Self-attention"],
    learn: {
      title: "Attention you can see",
      desc: "Compare Khmer and English tokens, then watch attention pick words.",
      tasks: ["Compare Khmer and English tokens side by side", "Read The Illustrated Transformer"]
    },
    build: {
      title: "Tokens and a tiny transformer",
      desc: "A tokenizer comparison and a character-level transformer.",
      folder: "levels/04-transformers",
      tasks: ["Count tokens for Khmer and English text", "Train a character-level transformer", "Generate a few lines of text"]
    },
    boss: { name: "The Attention Hydra", check: "Your model generates text" },
    resources: [
      { name: "Jay Alammar: The Illustrated Transformer", url: "https://jalammar.github.io/illustrated-transformer/" },
      { name: "Andrej Karpathy: Let's build GPT (part of Zero to Hero)", url: "https://karpathy.ai/zero-to-hero.html" }
    ]
  },
  {
    id: 5,
    title: "Building with LLMs",
    tagline: "APIs, tools and RAG",
    requires: 4,
    branch: "LLMs",
    badge: "Prompt Smith",
    skills: ["Calling an LLM API", "Structured output and tool use", "Retrieval (RAG)"],
    learn: {
      title: "How an LLM app works",
      desc: "Follow one question from your app to the model and back.",
      tasks: ["Call an LLM API and get structured output", "See how retrieval finds the right notes"]
    },
    build: {
      title: "Course-notes assistant",
      desc: "Answers questions over your own notes and shows its sources.",
      folder: "levels/05-llm-apps",
      tasks: ["Answer questions with an LLM API", "Add retrieval over your notes", "Show the source of each answer"]
    },
    boss: { name: "The Hallucination", check: "Every answer shows its source" },
    resources: [
      { name: "Anthropic courses", url: "https://github.com/anthropics/courses" }
    ]
  },
  {
    id: 6,
    title: "Evals and agents",
    tagline: "Measure quality, then give the model tools",
    requires: 5,
    branch: "LLMs",
    badge: "Judge and Jury",
    skills: ["Test sets and scoring", "LLM-as-judge", "Agent loops"],
    learn: {
      title: "Scoring answers",
      desc: "Grade answers by hand, then let a judge model try.",
      tasks: ["Grade answers by hand, then with a judge model", "Watch an agent loop step by step"]
    },
    build: {
      title: "Evals and an agent",
      desc: "A test set for your assistant, and an agent with a tool.",
      folder: "levels/06-evals-agents",
      tasks: ["Write a test set for your assistant", "Score it automatically", "Build an agent that uses a tool"]
    },
    boss: { name: "The Flaky Eval", check: "Your eval suite runs in one command" }
  },
  {
    id: 7,
    title: "MLOps capstone",
    tagline: "Khmer speech-to-text as a live service",
    requires: 6,
    branch: "MLOps",
    badge: "Model Shipped",
    skills: ["APIs and Docker", "CI/CD with an eval gate", "Cloud deploy and monitoring"],
    learn: {
      title: "From notebook to service",
      desc: "Trace one request through the API, the model and the logs.",
      tasks: ["Trace a request through API, model and logs", "Read the GitHub Actions basics"]
    },
    build: {
      title: "Khmer speech service",
      desc: "Your speech model behind an API and a Telegram voice bot.",
      folder: "levels/07-mlops",
      tasks: ["Put the model behind an API in Docker", "Block deploys when the error rate gets worse", "Ship a Telegram voice bot"]
    },
    boss: { name: "The 3 a.m. Outage", check: "The live bot answers a voice message" },
    resources: [
      { name: "Hugging Face Learn", url: "https://huggingface.co/learn" },
      { name: "GitHub Actions docs", url: "https://docs.github.com/actions" }
    ]
  },
  {
    id: 8,
    title: "AI security",
    tagline: "Attack your own app, then fix it",
    requires: 5,
    branch: "Security",
    badge: "Broke My Own App",
    skills: ["Prompt injection", "Jailbreaks and data leaks", "Defenses and rate limits"],
    learn: {
      title: "How attacks work",
      desc: "Try prompt injections in a safe sandbox.",
      tasks: ["Try prompt injections in a safe sandbox", "Read the OWASP LLM Top 10"]
    },
    build: {
      title: "Red-team report",
      desc: "Attack your Level 5 assistant, fix it, and write it up.",
      folder: "levels/08-security",
      tasks: ["Attack your Level 5 assistant", "Fix what broke and attack again", "Write up what you found"]
    },
    boss: { name: "The Prompt Injector", check: "Your report shows each attack and its fix" },
    resources: [
      { name: "OWASP GenAI Security Project (LLM Top 10)", url: "https://genai.owasp.org" }
    ]
  },
  {
    id: "B",
    bonus: true,
    title: "Robot vision",
    tagline: "Computer vision on a real robot",
    requires: 3,
    branch: "Robotics",
    badge: "Robot Eyes",
    skills: ["Object detection", "Running models on small devices"],
    learn: {
      title: "How a robot sees",
      desc: "Run object detection on your webcam and watch the boxes.",
      tasks: ["Run object detection on your webcam", "See how model size changes speed"]
    },
    build: {
      title: "Follow the object",
      desc: "A robot that finds and follows an object with its camera.",
      folder: "levels/bonus-robot-vision",
      tasks: ["Detect an object on the robot's camera", "Steer toward it", "Film a demo"]
    },
    boss: { name: "The Blurry Frame", check: "The robot follows the object on video" }
  }
];
