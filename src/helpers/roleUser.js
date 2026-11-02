const { role, role_user } = require('../models') // eslint-disable-line

// nama role user: role utama + role tambahan (role_user), role utama di urutan pertama
const namaRoleUser = (detUser, dataRole, roleUtama) => {
  const tambahan = (detUser && detUser.detail_role ? detUser.detail_role : [])
    .map(x => dataRole.find(item => parseInt(item.level) === parseInt(x.id_role)))
    .filter(x => x !== undefined)
    .map(x => x.name)
  return [...new Set([roleUtama, ...tambahan].filter(x => x))]
}

module.exports = {
  namaRoleUser,
  // role user dari token (role utama + role tambahan), berisi { name, level }
  getRoleUser: async (reqUser) => {
    const utama = await role.findOne({ where: { level: reqUser.level } })
    const tambahan = await role_user.findAll({
      where: { username: reqUser.name },
      include: [{ model: role, as: 'detail_role' }]
    })
    const list = [utama, ...tambahan.map(x => x.detail_role)].filter(x => x)
    return list.filter((x, i) => list.findIndex(y => y.name === x.name) === i)
  },
  // index ttd ajuan bayar (urut pembuat -> penyetuju) yang ditandatangani user.
  // Prioritas: role yang sedang giliran (sebelumnya sudah approve, sesudahnya belum),
  // bila tidak ada pakai posisi role utama seperti sebelumnya agar pesan error tetap sama
  cariTtdUser: (listTtd, listNama) => {
    const posisi = listTtd.map((x, i) => listNama.includes(x.jabatan) ? i : -1).filter(i => i !== -1)
    const giliran = posisi.find(i => i > 0 &&
      listTtd[i].status !== '1' &&
      listTtd[i - 1].status === '1' &&
      (i === listTtd.length - 1 || listTtd[i + 1].status === null))
    if (giliran !== undefined) return giliran
    const utama = listTtd.map(x => x.jabatan).lastIndexOf(listNama[0])
    return utama !== -1 ? utama : posisi.length > 0 ? posisi[posisi.length - 1] : -1
  }
}
