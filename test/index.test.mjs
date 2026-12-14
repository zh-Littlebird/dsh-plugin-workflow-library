import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'

const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-workflow-index-'))
try {
  const registered = []
  const agent = { id: 'session-1', session: { header: { cwd: root } } }
  let listedScope
  const ctx = {
    tools: {
      register(definition) {
        registered.push(definition)
        return () => {}
      },
      getAll(scope) {
        listedScope = scope
        return [{ name: 'pwsh' }, { name: 'read' }]
      },
    },
    effect(run) {
      run()
    },
  }

  apply(ctx, { root, registerSkills: false, autoIndex: false })
  const tool = registered.find((definition) => definition.name === 'workflow_save')
  assert.ok(tool)

  const result = await tool.execute(
    {
      name: 'deploy-model',
      title: '部署并验收模型',
      description: '从选卡到推理验收的完整流程',
      whenToUse: '需要在集群新建模型部署时',
      steps: [
        { title: '检查余量', action: '盘点 worker 与 GPU', how: 'inventory --kind gpus', tools: ['read'] },
        { title: '创建部署', action: '提交模型部署并等待 running' },
      ],
      validation: ['推理接口返回 200'],
    },
    { agent },
  )

  assert.equal(result.ok, true)
  assert.equal(listedScope, agent)
  assert.deepEqual(result.warnings, [])
} finally {
  await rm(root, { recursive: true, force: true })
}

console.log('index tests passed')
