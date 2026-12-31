import { mount } from "svelte";
import App from "./App.svelte";
import { ensureIsolation } from "./isolation";
import "./style.css";

const isolationProblem = await ensureIsolation();
const target = document.getElementById("app")!;
target.textContent = "";
mount(App, { target, props: { isolationProblem } });
