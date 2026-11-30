'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  // company pemilik area (PMA / RDI), data lama otomatis PMA
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('finances', 'company', {
      type: Sequelize.DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'PMA'
    })
    await queryInterface.addIndex('finances', ['company'], { name: 'finances_company' })
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeIndex('finances', 'finances_company')
    await queryInterface.removeColumn('finances', 'company')
  }
}
