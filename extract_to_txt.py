import json
import os
import re

log_path = r"C:\Users\YSrinu\.gemini\antigravity\brain\579e2aa6-bd2b-4056-8283-4b72764d274c\.system_generated\logs\transcript.jsonl"
out_path = "old_files_restored.txt"

if not os.path.exists(log_path):
    with open(out_path, 'w', encoding='utf-8') as out_f:
        out_f.write("Log file not found.")
    exit(0)

files_found = {}

def clean_filename(name):
    name = name.strip('"\'`{}()[] ')
    name = re.sub(r'[\\/*?:"<>|]', "", name)
    return name

with open(log_path, 'r', encoding='utf-8') as f:
    for line_num, line in enumerate(f, 1):
        try:
            step = json.loads(line)
            
            # Look inside tool_calls or system responses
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
                            if "backend" not in filepath and "frontend" not in filepath:
                                filename = clean_filename(os.path.basename(filepath))
                                if filename:
                                    if filename not in files_found:
                                        files_found[filename] = []
                                    files_found[filename].append(tc)
            
            # Also scan for typical file viewing responses
            for key in ["output", "content"]:
                if key in step and isinstance(step[key], str):
                    text = step[key]
                    if "File Path:" in text or "AbsolutePath" in text or "TargetFile" in text:
                        matches = re.findall(r"file:///([^\s`\"']+)", text)
                        for m in matches:
                            path = m.replace('/', '\\')
                            if "backend" not in path and "frontend" not in path:
                                filename = clean_filename(os.path.basename(path))
                                if filename:
                                    if filename not in files_found:
                                        files_found[filename] = []
                                    files_found[filename].append(text)
        except Exception as e:
            continue

with open(out_path, 'w', encoding='utf-8') as out_f:
    out_f.write("==================================================\n")
    out_f.write("RESTORED CODES OF OLD NODE/EXPRESS FILES\n")
    out_f.write("==================================================\n\n")
    
    for fname, refs in files_found.items():
        if fname in ["find_old_files.py", "extract_to_txt.py", "print_old_files.py", "old_files_restored.txt"]:
            continue
            
        best_content = None
        for data in refs:
            content_str = ""
            if isinstance(data, str):
                content_str = data
            elif isinstance(data, dict):
                # Check inside arguments or response
                content_str = str(data)
                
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
            out_f.write(f"### FILE: {fname}\n")
            out_f.write("```javascript\n" if fname.endswith('.js') else "```json\n" if fname.endswith('.json') else "```\n")
            out_f.write(best_content)
            out_f.write("\n```\n\n")
            out_f.write("--------------------------------------------------\n\n")
        else:
            out_f.write(f"### FILE: {fname} (Metadata references found but no full code logs)\n\n")

print("Done writing to old_files_restored.txt")
