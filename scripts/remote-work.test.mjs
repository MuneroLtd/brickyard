// The checks shots-vm.sh and browser-check-vm.sh run before they delete or re-own anything on another host.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const lib = path.join(import.meta.dirname, 'remote-work.sh')
const check = (dir) => spawnSync('bash', ['-c', '. "$0"; check_work_dir SHOTS_WORK "$1"', lib, dir], { encoding: 'utf8' })

describe('check_work_dir', () => {
  it('refuses an empty path, /, a home folder, a single part, dot parts and anything needing quotes', () => {
    for (const dir of ['', '/', '/root', '/home/sam', '/srv', '/srv/x/', '/srv/../etc', '/srv/./x', '/srv/x y', "/srv/x'y", '/srv/x;rm -rf ~', '/srv/$(id)', 'srv/x', '~/x']) {
      const r = check(dir)
      expect(r.status, dir).not.toBe(0)
      expect(r.stderr, dir).toMatch(/^refusing SHOTS_WORK/)
    }
  })

  it('accepts a plain absolute scratch path of two or more parts', () => {
    for (const dir of ['/srv/scratch', '/srv/scratch/brickyard', '/home/sam/brickyard-shots', '/tmp/by.shots_1']) expect(check(dir).status, dir).toBe(0)
  })
})
