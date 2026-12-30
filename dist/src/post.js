// Let the workflow save successful accounts before failing the job.
if (process.env.STATE_complete !== 'true') {
    console.error('::error::Could not confirm all account updates. Check the Grass summary and rerun the job.');
    process.exitCode = 1;
}
export {};
