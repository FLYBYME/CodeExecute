import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';

export const CompileInputSchema = z.object({

});
export type CompileInput = z.infer<typeof CompileInputSchema>;

export const CompileOutputSchema = z.object({
    success: z.boolean(),
    diagnostics: z.array(z.string()),
});
export type CompileOutput = z.infer<typeof CompileOutputSchema>;

export const CompileAction: ServiceAction<CompileInput, CompileOutput> = {
    name: 'codebases.compile',
    version: 1,
    description: 'Compiles the TypeScript files within a given codebase and returns any compilation diagnostics.',
    domain: 'compile',
    tags: ['compile'],
    input: CompileInputSchema,
    output: CompileOutputSchema,
    rest: {
        method: 'POST',
        path: '/compile',
    },
    handler: async (ctx: Context<CompileInput>): Promise<CompileOutput> => {
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }
        const vfs = new VirtualFileSystem('/');
        const compiler = new TypeScriptCompiler(vfs);


        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        const compileResult = await compiler.compileFiles();

        return {
            success: compileResult.success,
            diagnostics: compileResult.diagnostics,
        };
    },
};