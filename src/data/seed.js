import employees from '../../data/employees.json'
import attendance from '../../data/attendance.json'
import overtime from '../../data/overtime.json'
import removedEmployees from '../../data/removed_employees.json'

export const SEED = { employees, attendance, overtime, removedEmployees }
export const META = {
  site: 'DÉPÔT A6',
  manager: 'M. Ahmed RADI',
  cycleRule: '23 → 22',
  sourceFile: 'A6-Magasin (2).xlsx'
}
