import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { VirtualFileSystem } from 'vfs';
import crypto from 'crypto';
import fs from 'fs';

// Helper to load VFS
async function getVFS(ctx: Context<any>): Promise<{ vfs: VirtualFileSystem, save: () => Promise<void> }> {
    const codebaseID = ctx.metadata.codebaseID;
    if (!codebaseID) {
        throw new Error('Codebase ID not found');
    }
    const vfs = new VirtualFileSystem('/');
    const outputDir = process.env.CODEBASES_DIR || './codebases';
    const snapshotPath = `${outputDir}/${codebaseID}.json`;
    await vfs.loadFromDisk(snapshotPath);

    return {
        vfs,
        save: async () => await vfs.saveToDisk(snapshotPath)
    };
}

async function listCodebases(): Promise<string[]> {
    const outputDir = process.env.CODEBASES_DIR || './codebases';
    const files = await fs.promises.readdir(outputDir);
    return files.map(file => file.replace('.json', ''));
}

// --- delete ---

export const DeleteFileInputSchema = z.object({
    path: z.string().describe('Path to the file to delete'),
});
export type DeleteFileInput = z.infer<typeof DeleteFileInputSchema>;
export const DeleteFileOutputSchema = z.object({
    success: z.boolean(),
});

export const deleteFile: ServiceAction<DeleteFileInput, { success: boolean }> = {
    name: 'vfs.delete',
    version: 1,
    description: 'Delete a file from the VFS',
    domain: 'vfs',
    tags: ['vfs'],
    input: DeleteFileInputSchema,
    output: DeleteFileOutputSchema,
    rest: { method: 'POST', path: '/vfs/delete' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        vfs.delete(ctx.params.path);
        await save();
        return { success: true };
    },
};

// --- status ---

export const StatusInputSchema = z.object({});
export const StatusOutputSchema = z.object({
    modified: z.array(z.string()),
    new: z.array(z.string()),
    deleted: z.array(z.string()),
});

export const status: ServiceAction<{}, z.infer<typeof StatusOutputSchema>> = {
    name: 'vfs.status',
    version: 1,
    description: 'Get the VFS working directory status',
    domain: 'vfs',
    tags: ['vfs'],
    input: StatusInputSchema,
    output: StatusOutputSchema,
    rest: { method: 'POST', path: '/vfs/status' },
    handler: async (ctx) => {
        const { vfs } = await getVFS(ctx);
        const result = await vfs.status();
        return result;
    },
};

// --- commit ---

export const CommitInputSchema = z.object({
    message: z.string().describe('Commit message'),
    author: z.string().optional().nullable().describe('Author name'),
    parents: z.array(z.string()).optional().nullable().describe('Parent commit hashes'),
});
export const CommitOutputSchema = z.object({
    hash: z.string().describe('The new commit hash'),
});

export const commit: ServiceAction<z.infer<typeof CommitInputSchema>, z.infer<typeof CommitOutputSchema>> = {
    name: 'vfs.commit',
    version: 1,
    description: 'Create a new commit',
    domain: 'vfs',
    tags: ['vfs'],
    input: CommitInputSchema,
    output: CommitOutputSchema,
    rest: { method: 'POST', path: '/vfs/commit' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        const hash = await vfs.commit(ctx.params.message, ctx.params.author || undefined, ctx.params.parents || []);
        await save();
        return { hash };
    },
};

// --- checkout ---

export const CheckoutInputSchema = z.object({
    ref: z.string().describe('Ref or hash to checkout'),
});
export const CheckoutOutputSchema = z.object({
    success: z.boolean(),
});

export const checkout: ServiceAction<z.infer<typeof CheckoutInputSchema>, z.infer<typeof CheckoutOutputSchema>> = {
    name: 'vfs.checkout',
    version: 1,
    description: 'Checkout a specific ref or commit',
    domain: 'vfs',
    tags: ['vfs'],
    input: CheckoutInputSchema,
    output: CheckoutOutputSchema,
    rest: { method: 'POST', path: '/vfs/checkout' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        await vfs.checkout(ctx.params.ref);
        await save();
        return { success: true };
    },
};

// --- log ---

export const LogInputSchema = z.object({});
// Note: We'd define a stricter schema for GitCommit usually, but z.any() simplifies deep structures for this pass or we map manually.
// Defining minimal part of the commit for schema:
const GitCommitSchema = z.object({
    hash: z.string(),
    message: z.string(),
    author: z.string(),
    timestamp: z.number(),
    parents: z.array(z.string()),
    tree: z.string(),
});

export const LogOutputSchema = z.array(GitCommitSchema);

export const log: ServiceAction<{}, z.infer<typeof LogOutputSchema>> = {
    name: 'vfs.log',
    version: 1,
    description: 'Get commit history log',
    domain: 'vfs',
    tags: ['vfs'],
    input: LogInputSchema,
    output: LogOutputSchema,
    rest: { method: 'POST', path: '/vfs/log' },
    handler: async (ctx) => {
        const { vfs } = await getVFS(ctx);
        // Cast to any to satisfy type issues if vfs type defs mismatch slightly, 
        // but assuming vfs.log() returns GitCommit[] compatible objects.
        const history = await vfs.log();
        return history as any;
    },
};

// --- createBranch ---

export const CreateBranchInputSchema = z.object({
    name: z.string().describe('Name of the new branch'),
});
export const CreateBranchOutputSchema = z.object({
    success: z.boolean(),
});

export const createBranch: ServiceAction<z.infer<typeof CreateBranchInputSchema>, z.infer<typeof CreateBranchOutputSchema>> = {
    name: 'vfs.branch.create',
    version: 1,
    description: 'Create a new branch',
    domain: 'vfs',
    tags: ['vfs'],
    input: CreateBranchInputSchema,
    output: CreateBranchOutputSchema,
    rest: { method: 'POST', path: '/vfs/branch/create' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        await vfs.createBranch(ctx.params.name);
        await save();
        return { success: true };
    },
};

// --- deleteBranch ---

export const DeleteBranchInputSchema = z.object({
    name: z.string().describe('Name of the branch to delete'),
});
export const DeleteBranchOutputSchema = z.object({
    success: z.boolean(),
});

export const deleteBranch: ServiceAction<z.infer<typeof DeleteBranchInputSchema>, z.infer<typeof DeleteBranchOutputSchema>> = {
    name: 'vfs.branch.delete',
    version: 1,
    description: 'Delete a branch',
    domain: 'vfs',
    tags: ['vfs'],
    input: DeleteBranchInputSchema,
    output: DeleteBranchOutputSchema,
    rest: { method: 'POST', path: '/vfs/branch/delete' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        vfs.deleteBranch(ctx.params.name);
        await save();
        return { success: true };
    },
};

// --- merge ---

export const MergeInputSchema = z.object({
    branch: z.string().describe('Branch to merge into current HEAD'),
});
export const MergeOutputSchema = z.object({
    hash: z.string().describe('The new merge commit hash'),
});

export const merge: ServiceAction<z.infer<typeof MergeInputSchema>, z.infer<typeof MergeOutputSchema>> = {
    name: 'vfs.merge',
    version: 1,
    description: 'Merge a branch into the current HEAD',
    domain: 'vfs',
    tags: ['vfs'],
    input: MergeInputSchema,
    output: MergeOutputSchema,
    rest: { method: 'POST', path: '/vfs/merge' },
    handler: async (ctx) => {
        const { vfs, save } = await getVFS(ctx);
        const hash = await vfs.merge(ctx.params.branch);
        await save();
        return { hash };
    },
};

// --- init ---

export const initInputSchema = z.object({});

export const initOutputSchema = z.object({
    success: z.boolean(),
});

export const init: ServiceAction<z.infer<typeof initInputSchema>, z.infer<typeof initOutputSchema>> = {
    name: 'vfs.init',
    version: 1,
    description: 'Initialize a new VFS repository',
    domain: 'vfs',
    tags: ['vfs'],
    input: initInputSchema,
    output: initOutputSchema,
    rest: { method: 'POST', path: '/vfs/init' },
    handler: async (ctx) => {
        const codebaseID = crypto.randomUUID();
        const outputDir = process.env.CODEBASES_DIR || './codebases';
        const snapshotPath = `${outputDir}/${codebaseID}.json`;

        const vfs = new VirtualFileSystem('/');

        vfs.write('/README.md', 'Initial commit');
        vfs.write('/.gitignore', 'node_modules\nout\n.vscode\n.codebases\n.env\n.env.example\n\n');
        vfs.write('/src/index.ts', 'console.log("Hello World!");');

        await vfs.commit('Initial commit');

        await vfs.saveToDisk(snapshotPath);

        return { success: true };
    },
};


// List vfs --

export const listInputSchema = z.object({});

export const listOutputSchema = z.object({
    success: z.boolean(),
    codebaseIDs: z.array(z.string()),
});

export const list: ServiceAction<z.infer<typeof listInputSchema>, z.infer<typeof listOutputSchema>> = {
    name: 'vfs.list',
    version: 1,
    description: 'List all codebases',
    domain: 'vfs',
    tags: ['vfs'],
    input: listInputSchema,
    output: listOutputSchema,
    rest: { method: 'POST', path: '/vfs/list' },
    handler: async (ctx) => {
        const codebaseIDs = await listCodebases();
        return { success: true, codebaseIDs };
    },
};


// --- remove vfs ---

export const removeInputSchema = z.object({
    codebaseID: z.string().describe('The codebase ID to remove'),
});

export const removeOutputSchema = z.object({
    success: z.boolean(),
});

export const remove: ServiceAction<z.infer<typeof removeInputSchema>, z.infer<typeof removeOutputSchema>> = {
    name: 'vfs.remove',
    version: 1,
    description: 'Remove a codebase',
    domain: 'vfs',
    tags: ['vfs'],
    input: removeInputSchema,
    output: removeOutputSchema,
    rest: { method: 'POST', path: '/vfs/remove' },
    handler: async (ctx) => {
        const codebaseID = ctx.params.codebaseID;
        const outputDir = process.env.CODEBASES_DIR || './codebases';
        const snapshotPath = `${outputDir}/${codebaseID}.json`;

        const exists = await fs.promises.access(snapshotPath).then(() => true).catch(() => false);
        if (!exists) {
            return { success: false };
        }

        await fs.promises.unlink(snapshotPath);

        return { success: true };
    },
};