// The level list every page reads. Your own progress lives in progress.js.
//
// Each level has four steps: learn (its core topics, plus an interactive page),
// build (your own project), log (a write-up in LOG.md) and boss (a 5-question quiz
// plus a build check). XP per step unless a step sets its own: learn 80, build 120,
// log 40, boss 60. Learn is done when all its core topics are, not after one lesson.
// build.guide: a written guide in the repo, linked from the Quest page.
// Levels 1 to 9 grow one app, on a subject you pick.
// topics: the boxes on the roadmap. core() is needed before moving on, extra() can wait.
// requires: the level that must be cleared first (null = open from the start).
// branch: which skill on the radar the level grows.
// bonus: an optional spin-off that branches from the level in requires.

(function () {
  // reading links, each used by one or more topics
  var R = {
    roleLesson: ["Some assembly required on this site", "learn/00-ai-engineer.html"],
    aiEngineer: ["roadmap.sh: AI Engineer", "https://roadmap.sh/ai-engineer"],
    shell: ["The Missing Semester (MIT)", "https://missing.csail.mit.edu/"],
    gitLesson: ["The Git lesson on this site", "learn/00-git.html"],
    proGit: ["Pro Git book", "https://git-scm.com/book/en/v2"],
    myCommits: ["Your commits on GitHub", "https://github.com/vireakpanhaccc/project-code-zeta/commits/main"],
    python: ["The Python tutorial", "https://docs.python.org/3/tutorial/"],
    venv: ["Python docs: venv", "https://docs.python.org/3/library/venv.html"],
    http: ["MDN: HTTP overview", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview"],
    json: ["MDN: working with JSON", "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/JSON"],
    fastapi: ["FastAPI: first steps", "https://fastapi.tiangolo.com/tutorial/first-steps/"],
    ignore: ["GitHub: ignoring files", "https://docs.github.com/en/get-started/git-basics/ignoring-files"],
    sql: ["SQLBolt (interactive lessons)", "https://sqlbolt.com/"],
    docker: ["Docker: get started", "https://docs.docker.com/learn/"],
    pytest: ["pytest: get started", "https://docs.pytest.org/en/stable/getting-started.html"],

    llmShort: ["3Blue1Brown: LLMs, briefly", "https://www.3blue1brown.com/lessons/mini-llm/"],
    llmCourse: ["Hugging Face LLM course", "https://huggingface.co/learn/llm-course/chapter1/1"],
    tokenizers: ["Hugging Face LLM course: tokenizers", "https://huggingface.co/learn/llm-course/chapter2/4"],
    tokenPlay: ["The Tokenizer Playground", "https://huggingface.co/spaces/Xenova/the-tokenizer-playground"],
    contextWindows: ["Claude docs: context windows", "https://platform.claude.com/docs/en/build-with-claude/context-windows"],
    glossary: ["Claude docs: glossary", "https://platform.claude.com/docs/en/about-claude/glossary"],
    firstCall: ["Claude docs: your first API call", "https://platform.claude.com/docs/en/get-started"],
    hallucinations: ["Claude docs: reduce hallucinations", "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations"],

    prompting: ["Claude docs: prompt engineering", "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview"],
    promptGuide: ["Prompting Guide", "https://www.promptingguide.ai/"],
    structured: ["Claude docs: structured outputs", "https://platform.claude.com/docs/en/build-with-claude/structured-outputs"],
    streaming: ["Claude docs: streaming", "https://platform.claude.com/docs/en/build-with-claude/streaming"],
    caching: ["Claude docs: prompt caching", "https://platform.claude.com/docs/en/build-with-claude/prompt-caching"],
    contextEng: ["Anthropic: context engineering", "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents"],

    hub: ["Hugging Face Hub docs", "https://huggingface.co/docs/hub/index"],
    hfTasks: ["Hugging Face: tasks", "https://huggingface.co/tasks"],
    claudeModels: ["Claude docs: models", "https://platform.claude.com/docs/en/models/overview"],
    ollama: ["Ollama", "https://github.com/ollama/ollama"],
    lmStudio: ["LM Studio docs", "https://lmstudio.ai/docs/app"],
    openRouter: ["OpenRouter quickstart", "https://openrouter.ai/docs/quickstart"],
    tfjs: ["Transformers.js docs", "https://huggingface.co/docs/transformers.js/index"],

    hotLesson: ["Some like it hot on this site", "learn/01-temperature.html"],
    mapLesson: ["The meaning map on this site", "learn/04-embeddings.html"],
    catLesson: ["Honey, I stretched the cat on this site", "learn/math-vectors.html"],
    hillLesson: ["Downhill in the dark on this site", "learn/math-gradient.html"],
    lookLesson: ["Look who's talking on this site", "learn/math-attention.html"],
    netLesson: ["Lights, layers, action on this site", "learn/math-networks.html"],
    embeddings: ["Hugging Face: getting started with embeddings", "https://huggingface.co/blog/getting-started-with-embeddings"],
    semantic: ["Sentence Transformers: semantic search", "https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html"],
    mteb: ["Embedding model leaderboard", "https://huggingface.co/spaces/mteb/leaderboard"],
    chroma: ["Chroma docs", "https://docs.trychroma.com/docs/overview/introduction"],
    faiss: ["FAISS", "https://github.com/facebookresearch/faiss"],

    ragIntro: ["LlamaIndex: how RAG works", "https://developers.llamaindex.ai/python/framework/understanding/rag/"],
    retrieval: ["Anthropic: contextual retrieval", "https://www.anthropic.com/research/contextual-retrieval"],
    zoomcamp: ["LLM Zoomcamp", "https://github.com/DataTalksClub/llm-zoomcamp"],

    toolUse: ["Claude docs: tool use", "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview"],
    agents: ["Anthropic: building effective agents", "https://www.anthropic.com/research/building-effective-agents"],
    toolWriting: ["Anthropic: writing tools for agents", "https://www.anthropic.com/research/writing-tools-for-agents"],
    agentsCourse: ["Hugging Face Agents course", "https://huggingface.co/learn/agents-course"],
    mcpIntro: ["MCP: introduction", "https://modelcontextprotocol.io/docs/getting-started/intro"],
    mcpArch: ["MCP: architecture", "https://modelcontextprotocol.io/docs/learn/architecture"],
    mcpServer: ["MCP: build a server", "https://modelcontextprotocol.io/docs/develop/build-server"],
    claudeSdk: ["Claude Agent SDK", "https://code.claude.com/docs/en/agent-sdk/overview"],
    openaiSdk: ["OpenAI Agents SDK", "https://openai.github.io/openai-agents-python/"],
    adk: ["Google ADK", "https://adk.dev/"],
    reactPaper: ["The ReAct paper", "https://arxiv.org/abs/2210.03629"],
    skills: ["Claude docs: agent skills", "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview"],

    owasp: ["OWASP Top 10 for LLM apps", "https://genai.owasp.org/llm-top-10/"],
    injection: ["OWASP: prompt injection", "https://genai.owasp.org/llmrisk/llm01-prompt-injection/"],
    injectionSeries: ["Simon Willison on prompt injection", "https://simonwillison.net/series/prompt-injection/"],
    guardrails: ["Claude docs: stop jailbreaks and injections", "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks"],
    fairness: ["Google ML Crash Course: fairness", "https://developers.google.com/machine-learning/crash-course/fairness"],

    evals: ["Hamel Husain: your AI product needs evals", "https://hamel.dev/blog/posts/evals/"],
    tests: ["Claude docs: build tests", "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests"],
    langfuse: ["Langfuse docs", "https://langfuse.com/docs"],
    deepeval: ["DeepEval: get started", "https://deepeval.com/docs/getting-started"],
    ragas: ["RAGAS docs", "https://docs.ragas.io/en/stable/"],

    vision: ["Claude docs: vision", "https://platform.claude.com/docs/en/build-with-claude/vision"],
    whisper: ["Whisper", "https://github.com/openai/whisper"],
    audioCourse: ["Hugging Face Audio course", "https://huggingface.co/learn/audio-course/chapter0/introduction"],
    tts: ["Hugging Face: text to speech", "https://huggingface.co/tasks/text-to-speech"],
    diffusers: ["Diffusers docs", "https://huggingface.co/docs/diffusers/index"],
    claudeCode: ["Claude Code docs", "https://code.claude.com/docs/en/overview"],
    codex: ["Codex CLI", "https://github.com/openai/codex"],
    openCode: ["OpenCode docs", "https://opencode.ai/docs"],

    mdn: ["MDN: learn web development", "https://developer.mozilla.org/en-US/docs/Learn_web_development"],
    jsInfo: ["The Modern JavaScript Tutorial", "https://javascript.info/"],
    fetch: ["MDN: using fetch", "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch"],
    pages: ["GitHub Pages quickstart", "https://docs.github.com/en/pages/quickstart"],
    react: ["React: learn", "https://react.dev/learn"],
    gradio: ["Gradio quickstart", "https://gradio.app/guides/quickstart"],
    streamlit: ["Streamlit: get started", "https://docs.streamlit.io/get-started"],
    a11y: ["MDN: accessibility", "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility"],

    linear: ["3Blue1Brown: linear algebra", "https://www.3blue1brown.com/topics/linear-algebra"],
    networks: ["3Blue1Brown: neural networks", "https://www.3blue1brown.com/topics/neural-networks"],
    probability: ["Seeing Theory (visual probability)", "https://seeing-theory.brown.edu/"],
    pytorch: ["PyTorch: learn the basics", "https://docs.pytorch.org/tutorials/beginner/basics/intro.html"],
    zeroToHero: ["Karpathy: Zero to Hero", "https://karpathy.ai/zero-to-hero.html"],
    transformer: ["The Illustrated Transformer", "https://jalammar.github.io/illustrated-transformer/"],
    peft: ["Hugging Face PEFT (LoRA)", "https://huggingface.co/docs/peft/index"],
    quantization: ["Transformers: quantization", "https://huggingface.co/docs/transformers/main_classes/quantization"],
    fineTuning: ["Hugging Face LLM course: fine-tuning", "https://huggingface.co/learn/llm-course/chapter11/1"]
  };

  function core(id, title, about, doneWhen) {
    return { id: id, title: title, about: about, doneWhen: doneWhen, read: [].slice.call(arguments, 4) };
  }
  function extra(id, title, about) {
    return { id: id, title: title, about: about, optional: true, read: [].slice.call(arguments, 3) };
  }

  window.ZETA_REPO = "https://github.com/vireakpanhaccc/project-code-zeta";

  window.ZETA_SEASONS = [
    { id: "pilot", label: "Pilot", title: "Origin Story" },
    { id: "s1", label: "Season 1", title: "It's Alive" },
    { id: "s2", label: "Season 2", title: "Memory Unlocked" },
    { id: "s3", label: "Season 3", title: "With Great Power" },
    { id: "s4", label: "Season 4", title: "Endgame" }
  ];

  window.ZETA_LEVELS = [
    {
      id: 0, slug: "basics", season: "pilot",
      title: "Basics",
      tagline: "Command line, Git, Python and APIs",
      goal: "Run code, save it with Git and call an API.",
      requires: null, branch: "Code", badge: "Git Going",
      learn: { title: "How Git moves your work", desc: "Guess where each Git command takes your work.", page: "learn/00-git.html" },
      build: {
        title: "A small API, pushed to GitHub",
        desc: "Your first service. You write the code; ask for hints.",
        folder: "levels/00-setup", guide: "levels/00-setup/README.md",
        tasks: ["Make a virtual environment", "Write an API with two routes in FastAPI", "Try it in your browser at /docs", "Push it to GitHub with no keys or secrets in it"]
      },
      boss: { name: "The Merge Conflict", check: "Your API answers in the browser, and the code is on GitHub" },
      topics: [
        core("basics.role", "What an AI engineer does", "Builds products on top of models that already exist: connects them to data and tools, tests them and keeps them running.", "You can explain the job to a friend in two sentences.", R.roleLesson, R.aiEngineer),
        core("basics.cli", "Command line", "Typing commands to move around folders, run programs and install things.", "You can make a folder, move into it, list its files and run a script without the mouse.", R.shell),
        core("basics.git", "Git and GitHub", "Git saves snapshots of your work; GitHub keeps a copy online.", "You can add, commit and push a change, then find it on GitHub.", R.gitLesson, R.myCommits, R.proGit),
        core("basics.python", "Python", "The language most AI tools use: variables, loops, functions, files and errors.", "You can write a script that reads a file and copes when the file is missing.", R.python),
        core("basics.venv", "Virtual environments and packages", "A separate set of installed packages for each project, so projects don't break each other.", "You can create one, install from requirements.txt and say where the packages went.", R.venv),
        core("basics.api", "APIs, HTTP and JSON", "How programs ask each other for things over the web, and the text format they usually answer in.", "You can send a request, read the status code and pick a value out of the JSON.", R.http, R.json),
        core("basics.keys", "Keeping API keys secret", "A key is a password that can spend your money. It stays out of your code and out of Git.", "Your code reads the key from an environment variable, and .env is in .gitignore.", R.ignore),
        extra("basics.vs-ml", "AI engineer vs ML engineer", "An ML engineer mostly trains and tunes models. An AI engineer mostly builds with them.", R.aiEngineer),
        extra("basics.sql", "SQL", "The language for asking questions of a database.", R.sql),
        extra("basics.docker", "Docker", "Packs your app with what it needs, so it runs the same on another machine.", R.docker),
        extra("basics.tests", "Automated tests", "Code that checks your code every time you change it.", R.pytest)
      ]
    },
    {
      id: 1, slug: "llm", season: "s1",
      title: "How LLMs Work",
      tagline: "Tokens, context and your first model call",
      goal: "Understand what happens between your message and the reply.",
      requires: 0, branch: "LLMs", badge: "First Words",
      learn: { title: "Some like it hot", desc: "Watch a tiny model pick its next word, then turn up the heat.", page: "learn/01-temperature.html" },
      build: {
        title: "A chatbot in your terminal",
        desc: "The start of your app. Pick a subject you care about.",
        folder: "app",
        tasks: ["Pick your app's subject", "Send one message to a model and print the reply", "Keep the chat history, so it remembers the conversation", "Print how many tokens each reply used"]
      },
      boss: { name: "The Hallucination", check: "Your chatbot remembers what you said two messages ago" },
      topics: [
        core("llm.what", "What an LLM is", "A model trained on a huge amount of text to predict the next piece, again and again.", "You can explain why the same question can get different answers.", R.hotLesson, R.llmShort, R.llmCourse),
        core("llm.training", "Training vs inference", "Training is how a model learns, before you ever use it. Inference is using it, every time you send a message.", "You can say which of the two your app does.", R.llmCourse),
        core("llm.tokens", "Tokens", "The chunks of text a model reads and writes. You usually pay and wait per token.", "You guess the token count of a sentence, then check it.", R.tokenPlay, R.tokenizers),
        core("llm.context", "Context window", "The most text a model can handle at once, counting your input and its reply.", "You can say what happens when a chat grows past it.", R.contextWindows),
        core("llm.temperature", "Temperature", "How much randomness goes into picking the next token.", "You predict how low and high temperature change the replies, then try it.", R.hotLesson, R.glossary),
        core("llm.first-call", "Your first API call", "Sending system, user and assistant messages to a model from your own code.", "Your script prints a reply from a model.", R.firstCall),
        core("llm.made-up", "Made-up answers", "Models can sound sure and be wrong. This is called hallucination.", "You can show one wrong answer and say why it may have happened.", R.hallucinations),
        core("llm.cutoff", "Knowledge cutoff", "A model doesn't know what happened after its training data ends.", "You can say how your app would get newer facts.", R.glossary),
        extra("llm.top-k-p", "Top-k and top-p", "Two other ways to limit which tokens can be picked.", R.llmCourse),
        extra("llm.repetition", "Repetition penalty", "A setting that makes the model less likely to repeat itself."),
        extra("llm.fine-tuning", "Fine-tuning", "Training an existing model further on your own examples.", R.fineTuning),
        extra("llm.agi", "AI vs AGI", "Today's AI is uneven. AGI is the idea of a system that can do most things a person can."),
        extra("llm.inference-eng", "Inference engineering", "Making models answer faster and cheaper."),
        extra("llm.harness", "Harness engineering", "Building the code around a model: tools, checks, memory and retries.", R.agents)
      ]
    },
    {
      id: 2, slug: "prompt", season: "s1",
      title: "Prompt and Context Engineering",
      tagline: "Control what the model reads",
      goal: "Get reliable replies by controlling what the model reads.",
      requires: 1, branch: "LLMs", badge: "Prompt Smith",
      learn: { title: "Prompt lab", desc: "Change one line of a prompt and guess how the reply changes." },
      build: {
        title: "It replies in a set format",
        desc: "Your app's replies become something code can use.",
        folder: "app",
        tasks: ["Give it a system prompt with a clear role", "Make it return JSON with fields you choose", "Check the JSON and handle a bad reply", "Write down 5 inputs that test the format"]
      },
      boss: { name: "The Vague Request", check: "A new input comes back in the right format" },
      topics: [
        core("prompt.system", "System prompts and roles", "Standing instructions that set how the model behaves for the whole chat.", "Changing only the system prompt changes how your app answers.", R.prompting),
        core("prompt.clear", "Clear instructions and limits", "Say what you want, for whom, in what shape, and what to avoid.", "A friend could follow your prompt without asking a question.", R.prompting, R.promptGuide),
        core("prompt.shots", "Zero-shot and few-shot", "Asking with no examples, or showing a few first.", "You show a case where examples fix a bad reply.", R.promptGuide),
        core("prompt.structured", "Structured output", "Making the reply follow a format your code can read, such as JSON.", "Your code reads the fields without guessing.", R.structured),
        core("prompt.streaming", "Streaming", "Showing the reply piece by piece as it is written.", "Your chatbot prints words as they arrive.", R.streaming),
        core("prompt.context", "Choosing what goes into the context", "Context engineering: deciding which instructions, history, documents and tool results the model sees.", "You can list everything your app sends, and why.", R.contextEng),
        extra("prompt.reasoning", "Chain of thought", "Having the model reason step by step before it answers.", R.promptGuide),
        extra("prompt.caching", "Prompt caching", "Reusing the unchanged start of a prompt, so it costs less and runs faster.", R.caching),
        extra("prompt.compaction", "Context compaction", "Summarising a long chat so it still fits.", R.contextEng),
        extra("prompt.long", "Long documents", "Ways to work with text that barely fits, or doesn't.", R.contextWindows),
        extra("prompt.memory", "Memory", "Keeping facts from one chat for the next.", R.contextEng),
        extra("prompt.isolation", "Context isolation", "Giving a sub-task its own clean context, so it isn't distracted.", R.contextEng),
        extra("prompt.failures", "How context goes wrong", "Too much, too little, outdated or conflicting text leads to worse answers.", R.contextEng)
      ]
    },
    {
      id: 3, slug: "models", season: "s1",
      title: "AI Models",
      tagline: "Closed, open and local models",
      goal: "Pick the right model for a job, online or on your own machine.",
      requires: 2, branch: "LLMs", badge: "Character Select",
      learn: { title: "Model picker", desc: "Compare size, speed and price, and guess which model fits a job." },
      build: {
        title: "Compare three models",
        desc: "Choose your app's brain with evidence.",
        folder: "app",
        tasks: ["Run the same 5 questions on three models", "Include one that runs on your own machine", "Record quality, speed and cost for each", "Choose one and write why"]
      },
      boss: { name: "The Model Maze", check: "Your comparison table covers quality, speed and cost" },
      topics: [
        core("models.pretrained", "Pre-trained models", "Models someone else has already trained, ready to use.", "You can name one you used and what it is good at.", R.hub),
        core("models.open", "Closed vs open models", "Closed models are used through a company's API. Open-weight models can be downloaded and run yourself.", "You can give one reason to pick each.", R.hub),
        core("models.choosing", "Quality, speed and cost", "Bigger isn't always better: match the model to the job.", "You compare three models on your own examples.", R.claudeModels),
        core("models.api", "One model API", "Pick one provider (Claude, OpenAI or Gemini) and learn it well.", "Your app calls it, handles an error and reports the tokens used.", R.firstCall),
        core("models.hub", "Hugging Face Hub", "The main place to find open models and datasets.", "You can find a model for a task and read its licence.", R.hub, R.hfTasks),
        core("models.local", "Run a model locally", "Ollama downloads a small open model and runs it on your own machine.", "It answers with your Wi-Fi off.", R.ollama),
        extra("models.families", "Open model families", "Llama, Qwen, DeepSeek, Gemma, Mistral, Cohere and others. Check each licence.", R.hub),
        extra("models.lm-studio", "LM Studio", "A desktop app for trying local models without code.", R.lmStudio),
        extra("models.openrouter", "OpenRouter", "One API key for models from many providers.", R.openRouter),
        extra("models.compatible", "OpenAI-compatible APIs", "Many servers accept the same request shape as OpenAI's, so swapping models takes little code.", R.ollama),
        extra("models.transformersjs", "Transformers.js", "Runs small models right in the browser.", R.tfjs),
        extra("models.self-hosting", "Self-hosting", "Running a model on your own server: more control, and more to look after.")
      ]
    },
    {
      id: 4, slug: "embed", season: "s2",
      title: "Embeddings and Vector Databases",
      tagline: "Search by meaning",
      goal: "Find things by meaning, not exact words.",
      requires: 3, branch: "Data", badge: "Mapmaker",
      learn: { title: "The meaning map", desc: "Spin a 3D map of words and guess where new ones land.", page: "learn/04-embeddings.html" },
      build: {
        title: "Search your notes by meaning",
        desc: "Your app gets something of its own to search.",
        folder: "app",
        tasks: ["Gather 20 or more short notes on your subject", "Turn them into embeddings and store them in Chroma", "Search with questions that use different words", "Check the right note is in the top 3 for 10 questions"]
      },
      boss: { name: "The Look-Alike", check: "A question in new words finds the right note" },
      topics: [
        core("embed.what", "Embeddings", "A list of numbers that stands for the meaning of a piece of text.", "You can say why \"car\" and \"automobile\" end up close.", R.mapLesson, R.embeddings),
        core("embed.model", "Choosing an embedding model", "Models differ in the languages they handle, their size and their cost.", "You pick one and can say why.", R.mteb),
        core("embed.similarity", "Similarity search", "Finding the stored items whose numbers are closest to your question's.", "You can explain what a higher score means.", R.mapLesson, R.semantic),
        core("embed.database", "A vector database", "A store built to keep embeddings and find close ones fast. Start with Chroma.", "You add notes once and search them after restarting your program.", R.chroma),
        core("embed.indexing", "Indexing", "Organising the stored vectors so search stays quick as they grow.", "You can explain the trade-off between speed and exactness.", R.faiss),
        core("embed.semantic", "Semantic search", "Searching by meaning, not exact words.", "For 10 test questions, the right note is in the top 3.", R.mapLesson, R.semantic),
        extra("embed.uses", "Classification, recommendations, anomaly detection", "Other jobs embeddings do: sorting, suggesting and spotting the odd one out.", R.embeddings),
        extra("embed.models", "Other embedding models", "Sentence Transformers (free, runs locally), Jina, and APIs from OpenAI, Google and Cohere.", R.semantic),
        extra("embed.databases", "Other vector databases", "FAISS, Qdrant, Pinecone, Weaviate, LanceDB, Supabase and MongoDB Atlas. Learn one first.", R.faiss)
      ]
    },
    {
      id: 5, slug: "rag", season: "s2",
      title: "RAG",
      tagline: "Answers from your own documents",
      goal: "Answer from your own documents and show where each answer came from.",
      requires: 4, branch: "Data", badge: "Bookworm",
      learn: { title: "Follow one question", desc: "From question to chunks to answer, guessing which chunks get picked." },
      build: {
        title: "It answers from your notes",
        desc: "Your app now knows your subject, and proves it.",
        folder: "app",
        tasks: ["Split longer documents into chunks", "Send only the best chunks to the model", "Show the source of every answer", "Make it say it doesn't know when the notes don't cover it"]
      },
      boss: { name: "The Made-Up Source", check: "It cites a source, and admits when the notes don't cover something" },
      topics: [
        core("rag.vs-finetuning", "RAG vs fine-tuning", "RAG looks facts up when asked. Fine-tuning changes how the model behaves.", "You can pick the right one for three example problems.", R.ragIntro),
        core("rag.loading", "Loading documents", "Getting clean text out of files and pages.", "Your script reads your documents without junk text.", R.ragIntro),
        core("rag.chunking", "Chunking", "Cutting documents into pieces small enough to search and send.", "You compare two chunk sizes on the same questions.", R.retrieval),
        core("rag.retrieval", "Retrieval", "Picking the chunks most likely to hold the answer.", "You can see which chunks were picked for any question.", R.ragIntro),
        core("rag.sources", "Answers with sources", "The model answers from what was found, and says where it came from.", "Every answer shows its source or says it doesn't know.", R.hallucinations),
        core("rag.plain", "Build it in plain code first", "Do RAG once without a framework, so you know what each part does.", "You can explain your pipeline line by line.", R.zoomcamp),
        extra("rag.frameworks", "LangChain, LlamaIndex, Haystack, RAGFlow", "Frameworks that handle the plumbing once you understand it.", R.ragIntro),
        extra("rag.filters", "Metadata filters", "Narrowing the search by date, source or type before comparing meaning.", R.chroma),
        extra("rag.hybrid", "Keyword plus meaning search", "Mixing exact-word matching with embeddings, which helps with names and codes.", R.retrieval),
        extra("rag.reranking", "Reranking", "A second, more careful model re-orders the first results.", R.retrieval)
      ]
    },
    {
      id: 6, slug: "agents", season: "s3",
      title: "AI Agents and MCP",
      tagline: "Tools, loops and MCP",
      goal: "Let a model use tools, with limits you control.",
      requires: 5, branch: "Agents", badge: "Tool Wielder",
      learn: { title: "Watch an agent loop", desc: "Step through think, act and observe, guessing the next move." },
      build: {
        title: "Give it two tools",
        desc: "Your app can now do things, not just talk.",
        folder: "app",
        tasks: ["Add a search tool and one more tool", "Write the loop yourself, with a step limit", "Ask before any action that changes something", "Offer one tool through an MCP server"]
      },
      boss: { name: "The Runaway Loop", check: "It uses a tool correctly and stops at the step limit" },
      topics: [
        core("agents.tools", "Tool (function) calling", "The model asks for a function to be run; your code runs it and sends back the result.", "It picks the right tool for 5 test requests.", R.toolUse),
        core("agents.loop", "The agent loop", "Think, act, look at the result, and repeat until done.", "A log shows every step.", R.agents),
        core("agents.limits", "Step limits", "A maximum number of steps and a budget, so it can't run forever.", "A task that can't finish stops at the limit.", R.agents),
        core("agents.confirm", "Asking before acting", "Anything that changes or sends something waits for your yes.", "A delete request pauses for confirmation.", R.toolWriting),
        core("agents.by-hand", "One agent written by hand", "Build the loop yourself before using a kit.", "You can explain each part without naming a framework.", R.agentsCourse),
        core("agents.mcp", "MCP host, client and server", "The Model Context Protocol is a standard way to plug tools and data into AI apps.", "You can say which part is which in an app you use.", R.mcpIntro, R.mcpArch),
        core("agents.server", "A small MCP server", "Your own tool, offered to any app that speaks MCP.", "An MCP app calls your tool and gets a result.", R.mcpServer),
        extra("agents.sdks", "Agent SDKs", "Claude Agent SDK, OpenAI Agents SDK and Google ADK run the loop for you.", R.claudeSdk, R.openaiSdk, R.adk),
        extra("agents.react", "ReAct", "A pattern where the model takes turns reasoning and acting.", R.reactPaper),
        extra("agents.multi", "Multi-agent", "Several agents with separate jobs passing work along. Try one agent first.", R.agents),
        extra("agents.layers", "MCP data and transport layers", "What the messages say, and how they travel.", R.mcpArch),
        extra("agents.remote", "Local and remote servers", "A server can run on your machine or be reached over a network.", R.mcpArch),
        extra("agents.client", "MCP client", "The part inside an app that talks to a server.", R.mcpArch),
        extra("agents.skills", "Agent skills", "Folders of instructions an agent loads when a task needs them.", R.skills)
      ]
    },
    {
      id: 7, slug: "safety", season: "s3",
      title: "AI Safety and Ethics",
      tagline: "Prompt injection, privacy and bias",
      goal: "Know how your app can be attacked or do harm, and close the gaps.",
      requires: 6, branch: "Safety", badge: "Broke My Own App",
      learn: { title: "Attack sandbox", desc: "A safe toy assistant that a hidden instruction can take over." },
      build: {
        title: "Attack it, then fix it",
        desc: "Break your own app before someone else does.",
        folder: "app",
        tasks: ["Hide an instruction inside a note and see what happens", "Try to get the system prompt or private data out", "Fix what worked", "Keep the attacks as tests"]
      },
      boss: { name: "The Prompt Injector", check: "Your attacks are written down, and the fixed ones stay fixed" },
      topics: [
        core("safety.injection", "Prompt injection", "Text in a message, page or file that takes over your app's instructions.", "You can demonstrate one against your own app.", R.injection, R.injectionSeries),
        core("safety.privacy", "Privacy and security", "Know what data you send, who can see it, and what the app must never reveal.", "You can list what leaves your machine.", R.owasp),
        core("safety.checks", "Checking inputs and outputs", "Limit what goes in, and check what comes out before your code trusts it.", "Three bad inputs are handled safely.", R.guardrails),
        core("safety.bias", "Bias and fairness", "Models can treat groups of people differently.", "You try the same request with different names or languages and compare.", R.fairness),
        core("safety.users", "Knowing your users", "Decide who the app is for, what they may do and what could go wrong.", "You write down 3 ways it could be misused, and your answer to each.", R.owasp),
        core("safety.red-team", "Attacking your own app", "Trying to break it on purpose, then recording what worked.", "Each attack and its result is written down.", R.owasp),
        extra("safety.moderation", "Content moderation APIs", "Services that flag harmful text or images."),
        extra("safety.user-ids", "End-user IDs", "Sending an anonymous ID per user helps a provider trace abuse."),
        extra("safety.prompts", "Sturdier prompts", "Keeping instructions apart from outside text, and testing with nasty inputs.", R.guardrails),
        extra("safety.context", "Context security", "Controlling which documents and tool results can reach the model.", R.owasp)
      ]
    },
    {
      id: 8, slug: "evals", season: "s4",
      title: "Evals and Observability",
      tagline: "Test it, trace it, keep it good",
      goal: "Know whether a change made your app better or worse.",
      requires: 7, branch: "Ops", badge: "Trial Passed",
      learn: { title: "Score the answers", desc: "Mark answers right or wrong, then compare with automatic checks." },
      build: {
        title: "A test set that catches it getting worse",
        desc: "Your app has to prove itself after every change.",
        folder: "app",
        tasks: ["Write 20 questions with expected answers", "Score them all with one command", "Log tokens, time and cost for every request", "Break something on purpose and watch the score drop"]
      },
      boss: { name: "The Silent Regression", check: "One command scores the app, and a bad change lowers the score" },
      topics: [
        core("evals.test-set", "A test set", "Real example questions, with what a good answer looks like.", "You have 20, including some it should refuse.", R.tests, R.evals),
        core("evals.rules", "Rule checks", "Code that checks exact things: the format, a number, a required source.", "One command runs them all.", R.tests),
        core("evals.judge", "A model as judge", "Asking a model to grade answers against your criteria.", "You compare its grades with yours on 10 answers.", R.evals),
        core("evals.human", "Human review", "Reading real outputs yourself, and noting what goes wrong.", "You read 20 and group the mistakes.", R.evals),
        core("evals.metrics", "Metrics", "The numbers you track, such as right answers, right source found and wrong refusals.", "You can say which number matters most for your app, and why.", R.ragas),
        core("evals.regression", "Regression testing", "Running the same tests after every change to catch what got worse.", "A deliberately bad change lowers the score.", R.tests),
        core("evals.tracing", "Logging and tracing", "Recording each step of each request, so you can see what happened.", "For one bad answer, you can show which step failed.", R.langfuse),
        core("evals.cost", "Cost and speed", "Tokens, money and seconds per request.", "You know your average for each.", R.langfuse),
        extra("evals.production", "Production monitoring", "Watching quality, errors and cost once real people use it.", R.langfuse),
        extra("evals.trace-tools", "Tracing tools", "Langfuse, LangSmith, Helicone and Arize.", R.langfuse),
        extra("evals.eval-tools", "Eval tools", "DeepEval and RAGAS give you ready-made scoring.", R.deepeval, R.ragas)
      ]
    },
    {
      id: 9, slug: "multi", season: "s4",
      title: "Multimodal AI and Dev Tools",
      tagline: "Images, speech and AI coding tools",
      goal: "Work with images and sound, and use AI coding tools well.",
      requires: 8, branch: "LLMs", badge: "Eyes and Ears", icon: "eye",
      learn: { title: "Eyes and ears", desc: "See how pictures and sound become input for a model." },
      build: {
        title: "Add voice or images",
        desc: "Your app's last new ability, then a demo.",
        folder: "app",
        tasks: ["Choose one: voice in, voice out or image input", "Connect it to your app", "Test it with 5 real examples", "Record a one-minute demo"]
      },
      boss: { name: "The Blurry Frame", check: "The new feature works on an example it hasn't seen" },
      topics: [
        core("multi.vision", "Understanding images", "Sending a picture to a model and asking about it.", "Your app answers a question about a photo.", R.vision),
        core("multi.speech-to-text", "Speech to text", "Turning audio into text, for example with Whisper.", "You transcribe a recording of your own and check the mistakes.", R.whisper, R.audioCourse),
        core("multi.text-to-speech", "Text to speech", "Turning text into a voice.", "Your app reads an answer aloud.", R.tts),
        core("multi.coding-tools", "AI coding tools", "Assistants such as Claude Code or Codex that read and write code with you.", "You give one a small task and can explain every line it changed.", R.claudeCode, R.codex),
        core("multi.checking", "Checking their work", "Read the changes, run the tests and ask why.", "You catch a mistake an assistant made.", R.pytest),
        extra("multi.image-generation", "Image generation", "Creating pictures from a description.", R.diffusers),
        extra("multi.video", "Video", "Models that understand or create video."),
        extra("multi.audio", "Audio processing", "Working on sound itself: cleaning it, telling speakers apart, spotting events.", R.audioCourse),
        extra("multi.frameworks", "Multimodal with LangChain or LlamaIndex", "Frameworks for apps that mix text, images and audio."),
        extra("multi.other-tools", "OpenCode, Replit and others", "Other AI coding tools worth knowing about.", R.openCode)
      ]
    },
    {
      id: "W", slug: "web", bonus: true,
      title: "Web Development",
      tagline: "HTML, CSS and JavaScript",
      goal: "Give your app a page people can open.",
      requires: 0, branch: "Code", badge: "Face Lift",
      learn: { title: "How a page talks to a server", desc: "Follow a tap on a button all the way to your API and back." },
      build: {
        title: "A web page for your app",
        desc: "Your app gets a face.",
        folder: "app/web",
        tasks: ["Build a page with a text box and a reply area", "Call your API from the page", "Keep the model key on the server, never in the page", "Put it online and try it on your phone"]
      },
      boss: { name: "The Broken Button", check: "A friend can use your page on their phone" },
      topics: [
        core("web.html", "HTML", "The structure of a page.", "You build a page with a heading, a text box and a button.", R.mdn),
        core("web.css", "CSS", "How the page looks.", "It looks right on a phone and a laptop.", R.mdn),
        core("web.javascript", "JavaScript", "What the page does.", "Tapping the button changes the page.", R.jsInfo),
        core("web.fetch", "Calling your API", "The page asks your server and shows the answer.", "Your page shows your app's reply.", R.fetch),
        core("web.keys", "Keys stay on the server", "Visitors can read anything a web page contains, so secrets never go there.", "Your key appears nowhere in the page's code.", R.ignore),
        core("web.publish", "Publishing a site", "Putting your page online.", "A friend opens it on their phone.", R.pages),
        extra("web.react", "React", "A popular library for building larger interfaces.", R.react),
        extra("web.demos", "Gradio or Streamlit demos", "Python libraries that make a simple app page without HTML.", R.gradio, R.streamlit),
        extra("web.accessibility", "Phone layouts and accessibility", "Making it work on small screens, with a keyboard and with a screen reader.", R.a11y)
      ]
    },
    {
      id: "M", slug: "math", bonus: true,
      title: "Math and Model Training",
      tagline: "How models learn",
      goal: "See how a model learns by training a small one.",
      requires: 1, branch: "Math", badge: "Training Arc",
      learn: { title: "Downhill in the dark", desc: "Fit a line by hand, then watch the computer find it, step by step.", page: "learn/math-gradient.html" },
      build: {
        title: "Train a tiny model",
        desc: "A notebook you can explain.",
        folder: "levels/math",
        tasks: ["Fit a line with gradient descent, without a library", "Train a small neural network in PyTorch", "Plot the loss and explain what you see", "Overfit it on purpose, then fix it"]
      },
      boss: { name: "The Overfit Ogre", check: "Your notebook runs from top to bottom, with a loss curve" },
      topics: [
        core("math.vectors", "Vectors and matrices", "Lists and grids of numbers, and how multiplying by them moves things.", "You predict what a 2×2 matrix does to a square.", R.catLesson, R.linear),
        core("math.probability", "Probability", "Chances and how they are spread, which is how a model picks the next token.", "You can turn a list of scores into probabilities.", R.probability),
        core("math.gradient", "Loss and gradient descent", "Measure how wrong the model is, then nudge its numbers downhill.", "You fit a line and plot the loss falling.", R.hillLesson, R.networks),
        core("math.networks", "Neural networks", "Layers of simple sums and bends that learn patterns.", "You can follow one input through a tiny network by hand.", R.netLesson, R.networks, R.zeroToHero),
        core("math.pytorch", "PyTorch", "A widely used library for building and training models.", "You write a training loop that runs.", R.pytorch),
        core("math.attention", "Transformers and attention", "How a model decides which earlier words matter for the next one.", "You can explain it with one drawing.", R.lookLesson, R.transformer),
        extra("math.fine-tuning", "Fine-tuning an open model", "Continue training a model on your own examples.", R.fineTuning),
        extra("math.lora", "LoRA", "A cheaper way to fine-tune that trains only small added parts.", R.peft),
        extra("math.quantisation", "Quantisation", "Storing a model's numbers with less precision, so it is smaller and often faster.", R.quantization)
      ]
    }
  ];
})();
