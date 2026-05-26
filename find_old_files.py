import json
import os
import re

log_path = r"C:\Users\YSrinu\.gemini\antigravity\brain\579e2aa6-bd2b-4056-8283-4b72764d274c\.system_generated\logs\transcript.jsonl"
output_dir = "old_code_backup"
os.makedirs(output_dir, exist_ok=True)

print(f"Scanning log file: {log_path}")

# We will look for view_file outputs and other files containing original Express code
files_found = {}

if not os.path.exists(log_path):
    print("Error: Log file not found!")
    exit(1)

def clean_filename(name):
    # Remove quotes, backticks, spaces, brackets
    name = name.strip('"\'`{}()[] ')
    # Replace any invalid filename chars
    name = re.sub(r'[\\/*?:"<>|]', "", name)
    return name

with open(log_path, 'r', encoding='utf-8') as f:
    for line_num, line in enumerate(f, 1):
        try:
            step = json.loads(line)
            
            # Let's inspect tool_calls
            if "tool_calls" in step:
                for tc in step["tool_calls"]:
                    args = tc.get("arguments", tc.get("args", {}))
                    if isinstance(args, str):
                        try:
                            args = json.loads(args)
                        except:
                            pass
                    
                    if tc.get("name") in ["view_file", "write_to_file", "replace_file_content"]:
                        filepath = args.get("AbsolutePath") or args.get("TargetFile") or ""
                        if filepath and "study-ai-scheduler" in filepath:
                            # If it's not in the new backend or frontend directories, it's an old file!
                            if "backend" not in filepath and "frontend" not in filepath:
                                filename = clean_filename(os.path.basename(filepath))
                                if filename:
                                    if filename not in files_found:
                                        files_found[filename] = []
                                    files_found[filename].append((line_num, filepath, tc))
            
            # Also scan for typical file viewing responses or tool outputs
            # Check step content or output
            for key in ["output", "content"]:
                if key in step and isinstance(step[key], str):
                    text = step[key]
                    if "File Path:" in text or "AbsolutePath" in text or "TargetFile" in text:
                        # Let's see if we can find file paths
                        matches = re.findall(r"file:///([^\s`\"']+)", text)
                        for m in matches:
                            path = m.replace('/', '\\')
                            if "backend" not in path and "frontend" not in path:
                                filename = clean_filename(os.path.basename(path))
                                if filename:
                                    if filename not in files_found:
                                        files_found[filename] = []
                                    files_found[filename].append((line_num, path, text))
        except Exception as e:
            continue

print(f"Found references to {len(files_found)} files:")
for fname, refs in files_found.items():
    print(f"- {fname} ({len(refs)} versions in logs)")
    
    # Let's extract the most complete/detailed content
    best_content = None
    for line_num, path, data in refs:
        content_str = ""
        if isinstance(data, str):
            content_str = data
        elif isinstance(data, dict):
            content_str = str(data)
            
        # Let's extract code blocks if possible
        # Check if the output has line numbers (e.g., "1: ...")
        lines = content_str.split('\n')
        code_lines = []
        for l in lines:
            m = re.match(r"^\s*\d+:\s*(.*)", l)
            if m:
                code_lines.append(m.group(1))
        
        if code_lines:
            restored = "\n".join(code_lines)
            if not best_content or len(restored) > len(best_content):
                best_content = restored
                
    if best_content:
        out_path = os.path.join(output_dir, fname)
        with open(out_path, 'w', encoding='utf-8') as out_f:
            out_f.write(best_content)
        print(f"  -> Restored to {out_path}")
    else:
        # Write raw occurrences to debug
        out_path = os.path.join(output_dir, f"{fname}.raw.txt")
        with open(out_path, 'w', encoding='utf-8') as out_f:
            for line_num, path, data in refs:
                out_f.write(f"=== Line {line_num} ===\n{str(data)}\n\n")
        print(f"  -> Wrote raw logs to {out_path}")

print("Done! Check 'old_code_backup' directory.")
