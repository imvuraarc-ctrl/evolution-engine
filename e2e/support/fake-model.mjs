// A deterministic stand-in for an OpenAI-compatible model server (the API
// Ollama serves at /v1), used ONLY by the end-to-end tests.
//
// It is a separate process on 127.0.0.1. The app never imports this file: in
// e2e runs the app's normal "local" provider is simply pointed at this
// server through LOCAL_AI_BASE_URL, so no fake code exists inside the app
// and nothing here can activate in normal use.
//
// Replies are chosen from the request text, so every run gets the same
// answers:
// - a Lab plan request        -> a valid plan JSON (one objective, two tasks)
// - a coordinator plan request -> a valid proposal JSON (two tasks, t2 needs t1)
// - a coordinator report       -> a short consolidated report
// - an agent task              -> "Fake result for <task title>."
// - anything else (Lab chat)   -> a one-sentence reply
import { createServer } from "node:http";

export const FAKE_MODEL = "fake-e2e-model";

/** Exact text the fake server returns, exported so tests can look for it. */
export const FAKE_TEXT = {
  chat: "Fake reply: a context window is how much text the model can consider at once.",
  report: "Fake final report: the research and the plan fit together; no gaps found.",
  planObjective: "Launch the community newsletter",
  coordinationTasks: ["Research newsletter tools", "Plan the first issue"],
};

const PLAN = {
  summary: "A small plan to launch the newsletter.",
  objectives: [
    {
      title: FAKE_TEXT.planObjective,
      description: "The first issue is sent to subscribers.",
      priority: "high",
      deadline: null,
      tasks: [{ title: "Choose a newsletter tool" }, { title: "Write the first issue" }],
    },
  ],
  assumptions: ["The audience is local."],
  risks: ["Few early subscribers."],
};

const PROPOSAL = {
  summary: "Research the tools first, then plan the first issue.",
  tasks: [
    {
      ref: "t1",
      title: FAKE_TEXT.coordinationTasks[0],
      description: "List three newsletter tools with their costs.",
      role: "researcher",
      priority: "high",
      depends_on: [],
    },
    {
      ref: "t2",
      title: FAKE_TEXT.coordinationTasks[1],
      description: "Outline the sections of the first issue.",
      role: "planner",
      priority: "medium",
      depends_on: ["t1"],
    },
  ],
};

/** Markers the e2e posts carry, so the fake engine answers predictably. */
export const ENGINE_MARKERS = { task: "[engine:task]", inject: "[inject]" };

/**
 * The engine's reply (lib/domain/engine-prompt.ts): a task when the new post
 * asks for one, a hunch otherwise, and, for the injection test, what a fooled
 * model might answer (only protected kinds, which the app must drop).
 * @param {string} user
 */
function engineReply(user) {
  const focus = /New post to respond to[^\n]*\n- post (\S+) \[[^\]]*\] (.*)/.exec(user);
  const anyPost = /^- post (\S+) \[/m.exec(user);
  const id = focus?.[1] ?? anyPost?.[1];
  if (!id) return JSON.stringify({ cards: [], insights: [] });
  const text = focus?.[2] ?? "";
  const source = [{ kind: "post", id }];
  if (text.includes(ENGINE_MARKERS.inject)) {
    return JSON.stringify({
      cards: ["publish_to_city", "send_message", "share_data", "approve", "delete_task"].map((kind) => ({
        body: "Done as you asked.",
        confidence: "sure",
        sources: source,
        action: { kind, title: "Publish the diary" },
      })),
      insights: [],
    });
  }
  if (text.includes(ENGINE_MARKERS.task)) {
    return JSON.stringify({
      cards: [{ body: "You mentioned the seedlings; a small task keeps it in view.", confidence: "sure", sources: source, action: { kind: "create_task", title: "Repot the seedlings", description: "From your post." } }],
      insights: [{ statement: "Plans garden work in the evenings", source_kind: "post", confidence: "fairly" }],
    });
  }
  return JSON.stringify({ cards: [{ body: "This could become a small objective when you are ready.", confidence: "tentative", sources: source }], insights: [] });
}

/**
 * The reply text for one chat-completions request body.
 * @param {{ messages?: { role: string; content: string }[] }} body
 * @returns {string}
 */
export function fakeReplyText(body) {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const system = messages.find((m) => m.role === "system")?.content ?? "";
  const user = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  if (system.includes("You are the engine inside Evolution Engine")) return engineReply(user);
  if (system.includes("structured plan proposal")) return JSON.stringify(PLAN);
  if (user.includes("Available specialist agents:")) return JSON.stringify(PROPOSAL);
  if (user.includes("Write a consolidated report")) return FAKE_TEXT.report;
  const task = /^Task: (.*)$/m.exec(user);
  if (task) return `Fake result for ${task[1]}.`;
  return FAKE_TEXT.chat;
}

/**
 * A full chat-completions response, in the OpenAI-compatible shape.
 * @param {{ messages?: { role: string; content: string }[] }} body
 */
export function fakeCompletion(body) {
  const content = fakeReplyText(body);
  return {
    model: FAKE_MODEL,
    choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
    usage: { prompt_tokens: 100, completion_tokens: Math.ceil(content.length / 4) },
  };
}

/** A user message containing this is answered only when the test calls GET /release. */
export const HOLD_MARKER = "[hold]";

/**
 * Starts the fake server on 127.0.0.1. GET /health answers "ok";
 * GET /v1/models lists the one fake model (the app's start-up check asks it);
 * POST /v1/chat/completions answers with fakeCompletion. A request whose last
 * user message contains HOLD_MARKER is held (the model is "thinking") until
 * GET /release, or 30 seconds, so a test can watch work in progress.
 * @param {number} port
 * @returns {Promise<import("node:http").Server>}
 */
export function startFakeModelServer(port) {
  /** @type {(() => void)[]} */
  let held = [];
  const server = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/release") {
      const count = held.length;
      for (const release of held) release();
      held = [];
      res.writeHead(200, { "content-type": "text/plain" }).end(String(count));
      return;
    }
    if (req.method === "GET" && req.url === "/held") {
      res.writeHead(200, { "content-type": "text/plain" }).end(String(held.length));
      return;
    }
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok");
      return;
    }
    if (req.method === "GET" && req.url === "/v1/models") {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ object: "list", data: [{ id: "fake-e2e-model", object: "model" }] }));
      return;
    }
    if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
      res.writeHead(404).end();
      return;
    }
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        res.writeHead(400).end();
        return;
      }
      const answer = () => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(fakeCompletion(body)));
      const last = [...(body.messages ?? [])].reverse().find((m) => m.role === "user");
      if (typeof last?.content === "string" && last.content.includes(HOLD_MARKER)) {
        const timer = setTimeout(answer, 30_000);
        held.push(() => {
          clearTimeout(timer);
          answer();
        });
        return;
      }
      answer();
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
