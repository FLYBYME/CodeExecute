import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { VirtualFileSystem } from 'vfs';

export const ReaddirInputSchema = z.object({
    path: z.string().describe('Path to read directory'),
    recursive: z.boolean().describe('Whether to read subdirectories')
});
export type ReaddirInput = z.infer<typeof ReaddirInputSchema>;
export const readdirOutputSchema = z.array(z.string());
export type ReaddirOutput = z.infer<typeof readdirOutputSchema>;

export const readdir: ServiceAction<ReaddirInput, ReaddirOutput> = {
    name: 'fs.readdir',
    version: 1,
    description: 'Read a directory',
    domain: 'fs',
    tags: ['fs'],
    input: ReaddirInputSchema,
    output: readdirOutputSchema,
    rest: {
        method: 'POST',
        path: '/fs/readdir',
    },
    handler: async (ctx: Context<ReaddirInput>): Promise<ReaddirOutput> => {
        const { path: inputPath, recursive } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }
        const vfs = new VirtualFileSystem('/');

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        const files = await vfs.readdir(inputPath, { recursive, ignore: true });

        return files;
    },
};

export const WriteFileInputSchema = z.object({
    path: z.string().describe('Path to the file to write'),
    content: z.string().describe('Content to write to the file'),
});
export type WriteFileInput = z.infer<typeof WriteFileInputSchema>;

export const writeFileOutputSchema = z.object({
    success: z.boolean().describe('Whether the file was written successfully'),
});
export type WriteFileOutput = z.infer<typeof writeFileOutputSchema>;

export const writeFile: ServiceAction<WriteFileInput, WriteFileOutput> = {
    name: 'fs.writefile',
    version: 1,
    description: 'Write a file',
    domain: 'fs',
    tags: ['fs'],
    input: WriteFileInputSchema,
    output: writeFileOutputSchema,
    rest: {
        method: 'POST',
        path: '/fs/writefile',
    },
    handler: async (ctx: Context<WriteFileInput>): Promise<WriteFileOutput> => {
        const { path } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }
        const vfs = new VirtualFileSystem('/');

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        vfs.write(path, ctx.params.content);
        await vfs.saveToDisk(`${outputDir}/${codebaseID}.json`);

        return {
            success: true,
        };
    },
};

export const ReadFileInputSchema = z.object({
    path: z.string().describe('Path to the file to read'),
});
export type ReadFileInput = z.infer<typeof ReadFileInputSchema>;

export const readFileOutputSchema = z.object({
    content: z.string().describe('Content of the file'),
    path: z.string().describe('Path to the file'),
});
export type ReadFileOutput = z.infer<typeof readFileOutputSchema>;

export const readFile: ServiceAction<ReadFileInput, ReadFileOutput> = {
    name: 'fs.readfile',
    version: 1,
    description: 'Read a file',
    domain: 'fs',
    tags: ['fs'],
    input: ReadFileInputSchema,
    output: readFileOutputSchema,
    rest: {
        method: 'POST',
        path: '/fs/readfile',
    },
    handler: async (ctx: Context<ReadFileInput>): Promise<ReadFileOutput> => {
        const { path } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }
        const vfs = new VirtualFileSystem('/');

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        const file = vfs.read(path);

        if (!file) {
            throw new Error('File not found');
        }

        return {
            content: file.content,
            path: file.path,
        };
    },
};


// --- delete ---

export const DeleteFileInputSchema = z.object({
    path: z.string().describe('Path to the file to delete'),
});
export type DeleteFileInput = z.infer<typeof DeleteFileInputSchema>;
export const DeleteFileOutputSchema = z.object({
    success: z.boolean(),
});
export type DeleteFileOutput = z.infer<typeof DeleteFileOutputSchema>;

export const deleteFile: ServiceAction<DeleteFileInput, DeleteFileOutput> = {
    name: 'fs.deletefile',
    version: 1,
    description: 'Delete a file from the VFS',
    domain: 'fs',
    tags: ['fs'],
    input: DeleteFileInputSchema,
    output: DeleteFileOutputSchema,
    rest: { method: 'POST', path: '/fs/deletefile' },
    handler: async (ctx: Context<DeleteFileInput>): Promise<DeleteFileOutput> => {
        const { path } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }
        const vfs = new VirtualFileSystem('/');

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        vfs.delete(path);

        await vfs.saveToDisk(`${outputDir}/${codebaseID}.json`);

        return { success: true };
    },
};