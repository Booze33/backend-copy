import prisma from "../src/config/prisma.ts";

async function setupRLS() {
  try {
    console.log('🔧 Setting up Row Level Security...');

    // Enable RLS on attendances table
    console.log('📋 Checking table structure...');
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "attendances" ENABLE ROW LEVEL SECURITY;
    `);
    console.log('✅ Enabled RLS on attendances table');

    // Drop existing policies if they exist (for re-running the script)
    await prisma.$executeRawUnsafe(`
      DROP POLICY IF EXISTS parent_policy ON "attendances";
    `);
    await prisma.$executeRawUnsafe(`
      DROP POLICY IF EXISTS school_staff_policy ON "attendances";
    `);
    console.log('✅ Dropped existing policies on attendances');

    // Parent policy: only allow parents to see their own children's attendance
    await prisma.$executeRawUnsafe(`
      CREATE POLICY parent_policy
      ON "attendances"
      FOR SELECT
      USING (
        CASE 
          WHEN current_setting('app.current_parent', true) = '' THEN false
          ELSE "student_id"::uuid IN (
            SELECT id::uuid
            FROM "students"
            WHERE "parent_id"::uuid = current_setting('app.current_parent', true)::uuid
          )
        END
      );
    `);
    console.log('✅ Created parent policy on attendances');

    // School staff policy: can access data for their own school
    await prisma.$executeRawUnsafe(`
      CREATE POLICY school_staff_policy
      ON "attendances"
      FOR ALL
      USING (
        CASE 
          WHEN current_setting('app.current_tenant', true) = '' THEN false
          ELSE "student_id"::uuid IN (
            SELECT id::uuid
            FROM "students"
            WHERE "school_id"::uuid = current_setting('app.current_tenant', true)::uuid
          )
        END
      );
    `);
    console.log('✅ Created school staff policy on attendances');

    // Enable RLS on students table
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "students" ENABLE ROW LEVEL SECURITY;
    `);
    console.log('✅ Enabled RLS on students table');

    await prisma.$executeRawUnsafe(`
      DROP POLICY IF EXISTS student_school_policy ON "students";
    `);
    await prisma.$executeRawUnsafe(`
      DROP POLICY IF EXISTS student_parent_policy ON "students";
    `);
    console.log('✅ Dropped existing policies on students');

    // Students can only be accessed by their school (for staff)
    await prisma.$executeRawUnsafe(`
      CREATE POLICY student_school_policy
      ON "students"
      FOR ALL
      USING (
        CASE 
          WHEN current_setting('app.current_tenant', true) = '' THEN false
          ELSE "school_id"::uuid = current_setting('app.current_tenant', true)::uuid
        END
      );
    `);
    console.log('✅ Created school policy on students');

    // Students can be viewed by their parents
    await prisma.$executeRawUnsafe(`
      CREATE POLICY student_parent_policy
      ON "students"
      FOR SELECT
      USING (
        CASE 
          WHEN current_setting('app.current_parent', true) = '' THEN false
          ELSE "parent_id"::uuid = current_setting('app.current_parent', true)::uuid
        END
      );
    `);
    console.log('✅ Created parent policy on students');

    console.log('🎉 All RLS policies applied successfully!');
    
  } catch (error) {
    console.error('❌ Error setting up RLS:', error);

    // Let's also check what the actual error is by testing a simple query
    try {
      console.log('🔍 Testing simple UUID cast...');
      await prisma.$executeRawUnsafe(`
        SELECT current_setting('app.current_tenant', true)::uuid;
      `);
      console.log('✅ UUID casting works');
    } catch (castError) {
      console.error('❌ UUID casting failed:', castError);
      throw new Error('UUID casting not supported. You may need to use a different PostgreSQL version or setup.');
    }
    
    throw error;
  }
}

setupRLS()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
