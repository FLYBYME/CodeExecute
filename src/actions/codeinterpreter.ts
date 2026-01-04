import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';

export const CodeInterpreterInputSchema = z.object({
    code: z.string().describe('The TypeScript code to execute'),
});
export type CodeInterpreterInput = z.infer<typeof CodeInterpreterInputSchema>;

export const CodeInterpreterOutputSchema = z.object({
    success: z.boolean().describe('Whether the code execution was successful'),
    stdout: z.array(z.string()).describe('Standard output'),
    stderr: z.array(z.string()).describe('Standard error'),
    error: z.array(z.string()).nullable().optional().describe('Error message if execution failed'),
});
export type CodeInterpreterOutput = z.infer<typeof CodeInterpreterOutputSchema>;

export const CodeInterpreterAction: ServiceAction<CodeInterpreterInput, CodeInterpreterOutput> = {
    name: 'codebases.code_interpreter',
    version: 1,
    description: 'Executes provided TypeScript code within a sandboxed environment, allowing interaction with a virtual file system and codebase.',
    domain: 'code_interpreter',
    tags: ['code_interpreter'],
    input: CodeInterpreterInputSchema,
    output: CodeInterpreterOutputSchema,
    rest: {
        method: 'POST',
        path: '/codebases/code_interpreter',
    },
    handler: async (ctx: Context<CodeInterpreterInput>): Promise<CodeInterpreterOutput> => {
        const { code } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }

        const docker = new DockerSandbox();
        const vfs = new VirtualFileSystem('/');
        const compiler = new TypeScriptCompiler(vfs);

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        await vfs.write('/src/agent.ts', code);

        const compileResult = await compiler.compileFiles();
        if (compileResult.success === false) {
            return {
                success: false,
                stdout: [],
                stderr: [],
                error: compileResult.diagnostics
            };
        }

        await vfs.saveToDisk(`${outputDir}/${codebaseID}.json`);

        const entryPoint = vfs.read(`/${compiler.outputFolder()}/agent.js`);

        if (!entryPoint) {
            throw new Error("Entry point not found");
        }

        const {
            stderr,
            stdout
        } = await docker.execute({
            vfs,
            entryPoint,
            timeoutMs: 30 * 1000,
        });

        return {
            success: true,
            stdout,
            stderr,
            error: null
        };
    },
};