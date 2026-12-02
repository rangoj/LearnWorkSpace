export const models = [
  {id:'gpt-4.1-mini', label:'OpenAI · GPT-4.1 mini'},
  {id:'gpt-4.1', label:'OpenAI · GPT-4.1'},
  {id:'qwen-plus', label:'通义千问 · Qwen Plus（中国内地）'},
  {id:'deepseek-flash', label:'DeepSeek · Flash'},
  {id:'deepseek-v4-pro', label:'DeepSeek · V4 Pro'},
] as const;

export function chatEndpoint(model:string){
  switch(model){
    case 'deepseek-flash':
    case 'deepseek-v4-pro':
      return 'https://api.deepseek.com/chat/completions';
    case 'qwen-plus':
      return 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
    default:
      return null;
  }
}
