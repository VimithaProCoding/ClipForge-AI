import { spawn } from "child_process";
import readline from "readline";

export function runTranscribe(video_path, output_path, job_id="") {
    return new Promise((resolve, reject) => {

        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\transcribe_audio.py",
            "-i", video_path,
            "-o", output_path
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });

        const finishedWithError = (error) => {
            rl.close();
            reject(new Error(`Transcription process failed: ${error}`));
        }

        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return; // Ignore empty lines
    
            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`
                const progress = `${data.progress}%`
    
                // if (data.status === "running") {
                //     console.log(`${stepLabel} [${progress}]: ${data.message}`);
                // } else 
                if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);

                } else if (data.status === "error") {
                    finishedWithError(data.message)
                    return;

                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);

                }
            } catch (e) {
                finishedWithError(e.message)
                return;
            }

            
        });

        pythonProcess.stderr.on("data", (data) => {
            finishedWithError(data.toString().trim());
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                resolve();
            } else {
                finishedWithError(`process exited with code ${code}`);
            }

        });
    });
}


export function runGenerateCaptionAss(transcript_path, output_path, job_id = "") {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\generate_caption_ass.py",
            "-i", transcript_path,
            "-o", output_path
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });


        // Ensure the promise settles only once even if multiple events fire
        const finishedWithError = (error) => {
            rl.close();
            reject(new Error(`Caption generation process failed: ${error}`));
        };


        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return; // Ignore empty lines

            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`;
                const progress = `${data.progress}%`;

                // if (data.status === "running") {
                //     console.log(`${stepLabel} [${progress}]: ${data.message}`);
                // } else 
                if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "error") {
                    finishedWithError(data.message);
                    return;
                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);
                }
            } catch (e) {
                finishedWithError(e.message);
                return;
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            finishedWithError(data.toString().trim());
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                rl.close()
                resolve()
            } else {
                finishedWithError(`process exited with code ${code}`);
            }
        });
    });
}


export function runGenerateOverlaysAss(transcript_path, output_path, job_id = "") {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\generate_overlays_ass.py",
            "-i", transcript_path,
            "-o", output_path
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });

        const finishedWithError = (error) => {
            rl.close();
            reject(new Error(`Overlay generation process failed: ${error}`));
        };

        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return;

            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`;
                const progress = `${data.progress}%`;

                if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "error") {
                    finishedWithError(data.message);
                    return;
                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);
                }
            } catch (e) {
                finishedWithError(e.message);
                return;
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            finishedWithError(data.toString().trim());
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                rl.close();
                resolve();
            } else {
                finishedWithError(`process exited with code ${code}`);
            }
        });
    });
}


export function runBuildFilterComplex(transcript_path, output_path, caption_path, overlay_path, job_id = "") {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\build_filter_complex.py",
            "-i", transcript_path,
            "-o", output_path,
            "--captions", caption_path,
            "--overlay", overlay_path
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });

        const finishedWithError = (error) => {
            rl.close();
            reject(new Error(`Filter complex build process failed: ${error}`));
        };

        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return;

            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`;
                const progress = `${data.progress}%`;

                if (data.status === "running") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "error") {
                    finishedWithError(data.message);
                    return;
                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);
                }
            } catch (e) {
                finishedWithError(e.message);
                return;
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            finishedWithError(data.toString().trim());
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                rl.close();
                resolve();
            } else {
                finishedWithError(`process exited with code ${code}`);
            }
        });
    });
}


export function runApplyMusic(video_path, transcript_path, output_path, mode = "duplicate", job_id = "") {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\apply_music.py",
            "-i", video_path,
            "-t", transcript_path,
            "-o", output_path,
            "--mode", mode
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });

        let stderrOutput = "";
        let settled = false;

        const finishedWithError = (error) => {
            if (settled) return;
            settled = true;
            rl.close();
            reject(new Error(`Background music process failed: ${error}`));
        };

        const finishedSuccess = () => {
            if (settled) return;
            settled = true;
            rl.close();
            resolve();
        };

        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return;

            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`;
                const progress = `${data.progress}%`;

                // if (data.status === "running") {
                //     console.log(`${stepLabel} [${progress}]: ${data.message}`);
                // } else 
                if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "error") {
                    finishedWithError(data.message);
                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);
                }
            } catch (e) {
                finishedWithError(e.message);
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            stderrOutput += data.toString();
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                finishedSuccess();
            } else {
                const detail = stderrOutput.trim() || `process exited with code ${code}`;
                finishedWithError(detail);
            }
        });
    });
}


export function runRenderVideo(video_path, transcript_path, filter_path, output_path, job_id = "") {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn("python", [
            "-u",
            "scripts\\render_video.py",
            "-i", video_path,
            "-t", transcript_path,
            "-f", filter_path,
            "-o", output_path
        ]);

        const rl = readline.createInterface({
            input: pythonProcess.stdout,
            terminal: false
        });

        const finishedWithError = (error) => {
            rl.close();
            reject(new Error(`Video rendering process failed: ${error}`));
        };

        rl.on("line", (line) => {
            const log = line.trim();
            if (!log) return;

            try {
                const data = JSON.parse(log);
                const stepLabel = `[${job_id}] ${data.step}`;
                const progress = `${data.progress}%`;

                if (data.status === "running") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "completed") {
                    console.log(`${stepLabel} [${progress}]: ${data.message}`);
                } else if (data.status === "error") {
                    finishedWithError(data.message);
                    return;
                } else {
                    console.log(`[${stepLabel} | ${data.status}]: ${data.message || ""}`);
                }
            } catch (e) {
                finishedWithError(e.message);
                return;
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            finishedWithError(data.toString().trim());
        });

        pythonProcess.on("close", (code) => {
            if (code === 0) {
                rl.close();
                resolve();
            } else {
                finishedWithError(`process exited with code ${code}`);
            }
        });
    });
}