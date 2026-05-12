const { Sequelize } = require('sequelize');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const sequelize = new Sequelize(
  process.env.DATABASE_URL || 'postgresql://community_db_5c17_user:vuOgHJG9v67umqbgTG0AjWX5xK4bejKY@dpg-d81lapf7f7vs73ckd72g-a.oregon-postgres.render.com/community_db_5c17',
  {
    dialect: 'postgres',
    protocol: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
  }
);

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL Connected Successfully');

    const { User, Service, Request, Review, Payment } = sequelize.models;

    // Service belongs to User
    Service.belongsTo(User, { foreignKey: 'providerId' });
    User.hasMany(Service, { foreignKey: 'providerId', onDelete: 'CASCADE' });

    // Request belongs to User and Service
    Request.belongsTo(User, { foreignKey: 'userId' });
    Request.belongsTo(Service, { foreignKey: 'serviceId' });
    User.hasMany(Request, { foreignKey: 'userId', onDelete: 'CASCADE' });
    Service.hasMany(Request, { foreignKey: 'serviceId', onDelete: 'CASCADE' });

    // Review belongs to User and Service
    Review.belongsTo(User, { foreignKey: 'userId' });
    Review.belongsTo(Service, { foreignKey: 'serviceId' });
    User.hasMany(Review, { foreignKey: 'userId', onDelete: 'CASCADE' });
    Service.hasMany(Review, { foreignKey: 'serviceId', onDelete: 'CASCADE' });

    // Payment belongs to User
    Payment.belongsTo(User, { foreignKey: 'userId' });
    User.hasMany(Payment, { foreignKey: 'userId', onDelete: 'CASCADE' });

    // Sync database tables
    await sequelize.sync({ alter: true });

    console.log('Database tables synced.');
  } catch (error) {
    console.error('PostgreSQL connection error:', error.message);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };