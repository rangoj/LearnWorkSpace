const complexTasks = /多步推导|逐步证明|综合分析|案例分析|比较.{1,30}(优劣|权衡)|设计.{0,20}(方案|实验)|case study|trade-?offs|derive step by step/i;

export function selectCoachModel(mode:string, question:string){
  if (['知识地图','实践','反馈','周回顾'].includes(mode) || complexTasks.test(question)) {
    return 'deepseek-v4-pro';
  }
  return 'deepseek-flash';
}
