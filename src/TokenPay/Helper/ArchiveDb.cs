using FreeSql;

namespace TokenPay.Helper
{
    /// <summary>
    /// 归档数据库包装类，用于与主 IFreeSql 区分注入。
    /// </summary>
    public class ArchiveDb
    {
        public IFreeSql FreeSql { get; }

        public ArchiveDb(IFreeSql freeSql)
        {
            FreeSql = freeSql;
        }
    }
}
