// filter company (PMA / RDI) untuk list transaksi
// frontend mengirim header X-Company pada setiap request; middleware companyScope
// hanya aktif di endpoint list yang didaftarkan, lalu hook beforeFind / beforeCount
// pada model transaksi menambahkan kondisi kode_plant milik company tsb.
// dengan cara ini seluruh cabang role di controller ikut terfilter tanpa diubah satu per satu.
const { AsyncLocalStorage } = require('async_hooks')
const { Op } = require('sequelize')

const COMPANY_LIST = ['PMA', 'RDI']
// company bawaan: transaksi dengan kode_plant yang tidak terdaftar di master finance dianggap milik company ini
const DEFAULT_COMPANY = 'PMA'
const storage = new AsyncLocalStorage()

// normalisasi nilai company, selain PMA / RDI dianggap all
const parseCompany = (val) => {
  const company = `${val === undefined || val === null ? '' : val}`.trim().toUpperCase()
  return COMPANY_LIST.includes(company) ? company : 'all'
}

const getCompanyReq = (req) => parseCompany(req.headers['x-company'] || (req.query && req.query.company))

// middleware: paths = daftar path (relatif router) yang boleh difilter
const companyScope = (paths) => async (req, res, next) => {
  const company = getCompanyReq(req)
  if (company === 'all' || !paths.includes(req.path)) {
    return next()
  }
  try {
    const { finance } = require('../models')
    const isDefault = company === DEFAULT_COMPANY
    // company bawaan: kecualikan area company lain; company lain: hanya area miliknya
    const listArea = await finance.findAll({
      where: isDefault ? { company: { [Op.ne]: company } } : { company },
      attributes: ['kode_plant'],
      raw: true
    })
    const kodes = listArea.map(x => `${x.kode_plant}`)
    if (isDefault && kodes.length === 0) {
      return next()
    }
    // kode dummy agar company tanpa area menghasilkan data kosong, bukan semua data
    storage.run({ exclude: isDefault, kodes: kodes.length > 0 ? kodes : ['__none__'] }, () => next())
  } catch (error) {
    next(error)
  }
}

const addCompanyWhere = (options) => {
  const scope = storage.getStore()
  if (!scope) return
  const cond = scope.exclude
    ? { [Op.or]: [{ kode_plant: { [Op.notIn]: scope.kodes } }, { kode_plant: null }] }
    : { kode_plant: { [Op.in]: scope.kodes } }
  options.where = options.where ? { [Op.and]: [options.where, cond] } : cond
}

// pasang hook ke model transaksi yang punya kolom kode_plant
const registerCompanyHooks = (models) => {
  models.forEach(model => {
    model.addHook('beforeFind', 'companyScope', addCompanyWhere)
    model.addHook('beforeCount', 'companyScope', addCompanyWhere)
  })
}

// daftar company dari list no_transaksi (area yang tidak ada di master finance dianggap company bawaan)
const companyOfList = async (model, list) => {
  const { finance } = require('../models')
  if (!Array.isArray(list) || list.length === 0) return []
  const rows = await model.findAll({ where: { no_transaksi: list }, attributes: ['kode_plant'], raw: true })
  const kodes = [...new Set(rows.map(x => `${x.kode_plant}`))]
  const listArea = kodes.length > 0 ? await finance.findAll({ where: { kode_plant: kodes }, attributes: ['kode_plant', 'company'], raw: true }) : []
  return [...new Set(kodes.map(kode => {
    const area = listArea.find(x => `${x.kode_plant}` === kode)
    return area && area.company ? area.company : DEFAULT_COMPANY
  }))]
}

module.exports = { COMPANY_LIST, DEFAULT_COMPANY, parseCompany, getCompanyReq, companyScope, registerCompanyHooks, companyOfList }
