import { buildProgram } from "../src/commands/index.js";
await buildProgram().parseAsync(process.argv);
